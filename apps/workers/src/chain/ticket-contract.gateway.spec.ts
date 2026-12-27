import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Spec } from "@stellar/stellar-sdk/contract";

import {
  SorobanTicketContractGateway,
  TicketContractError,
  uuidToBytes,
} from "./ticket-contract.gateway";

const repositoryRoot = join(__dirname, "..", "..", "..", "..");
const contractsDir = join(repositoryRoot, "packages", "contracts");

// The spec embedded by Caatinga in the versioned bindings (D-25): the gateway's hand-written
// calls must keep matching it whenever the contract changes and the bindings are regenerated.
function bindingsSpec(): Spec {
  const client = readFileSync(join(contractsDir, "bindings", "ticket", "src", "client.ts"), "utf8");
  const match = /new Spec\((\[[^\]]*\])/.exec(client);
  if (match === null) {
    throw new Error("Spec entries not found in the generated bindings.");
  }
  return new Spec(JSON.parse(match[1]!) as string[]);
}

function signature(spec: Spec, name: string): string {
  const func = spec.getFunc(name);
  const inputs = func
    .inputs()
    .map((input) => `${input.name().toString()}:${input.type().switch().name}`)
    .join(",");
  const outputs = func
    .outputs()
    .map((output) => output.switch().name)
    .join(",");
  return `${inputs}->${outputs}`;
}

describe("TicketContract gateway", () => {
  it("encodes UUIDs as the contract's BytesN<16>", () => {
    expect(uuidToBytes("00112233-4455-6677-8899-aabbccddeeff")).toEqual(
      Buffer.from("00112233445566778899aabbccddeeff", "hex"),
    );
    expect(() => uuidToBytes("not-a-uuid")).toThrow("invalid_uuid");
  });

  it("offers more than the minimum fee, so a full ledger does not leave the ticket behind", async () => {
    const gateway = new SorobanTicketContractGateway({
      contractId: `C${"A".repeat(55)}`,
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
      signerSecretKey: "",
    });
    const event = jest.fn().mockResolvedValue({ isReadCall: true, result: null });
    (gateway as unknown as { client: Promise<unknown> }).client = Promise.resolve({ event });

    await gateway.event("00112233-4455-6677-8899-aabbccddeeff");

    expect(event).toHaveBeenCalledWith(expect.anything(), { fee: "100000" });
  });

  it("calls the functions exactly as the versioned bindings describe them", () => {
    const spec = bindingsSpec();

    expect(signature(spec, "event")).toBe("event_id:scSpecTypeBytesN->scSpecTypeOption");
    expect(signature(spec, "set_event_capacity")).toBe(
      "event_id:scSpecTypeBytesN,capacity:scSpecTypeU32->scSpecTypeResult",
    );
    expect(signature(spec, "token_of")).toBe("ticket_id:scSpecTypeBytesN->scSpecTypeOption");
    expect(signature(spec, "mint")).toBe(
      "ticket_id:scSpecTypeBytesN,event_id:scSpecTypeBytesN,to:scSpecTypeAddress->scSpecTypeResult",
    );
    expect(signature(spec, "ticket")).toBe("token_id:scSpecTypeU32->scSpecTypeResult");
    expect(signature(spec, "check_in")).toBe("token_id:scSpecTypeU32->scSpecTypeResult");
  });

  describe("checkIn", () => {
    const ok = <T>(value: T) => ({ isOk: () => true, unwrap: () => value });
    const refused = (code: number) => ({ isOk: () => false, unwrapErr: () => ({ code }) });

    function gatewayWith(methods: Record<string, jest.Mock>): SorobanTicketContractGateway {
      const gateway = new SorobanTicketContractGateway({
        contractId: `C${"A".repeat(55)}`,
        rpcUrl: "https://soroban-testnet.stellar.org",
        networkPassphrase: "Test SDF Network ; September 2015",
        signerSecretKey: "",
      });
      (gateway as unknown as { client: Promise<unknown> }).client = Promise.resolve(methods);
      return gateway;
    }

    const ticket = (checkedIn: boolean) =>
      jest.fn().mockResolvedValue({ result: ok({ checked_in: checkedIn }) });

    it("sends the check-in of a ticket still out", async () => {
      const signAndSend = jest
        .fn()
        .mockResolvedValue({ result: ok(null), sendTransactionResponse: { hash: "h" } });
      const checkIn = jest.fn().mockResolvedValue({ result: ok(null), signAndSend });

      await expect(
        gatewayWith({ ticket: ticket(false), check_in: checkIn }).checkIn(7),
      ).resolves.toEqual({ transactionHash: "h" });
      expect(checkIn).toHaveBeenCalledWith({ token_id: 7 }, { fee: "100000" });
      expect(signAndSend).toHaveBeenCalledTimes(1);
    });

    it("sends nothing for a ticket the contract already let in", async () => {
      const checkIn = jest.fn();

      await expect(
        gatewayWith({ ticket: ticket(true), check_in: checkIn }).checkIn(7),
      ).resolves.toEqual({ transactionHash: null });
      expect(checkIn).not.toHaveBeenCalled();
    });

    it("takes AlreadyCheckedIn as done and any other refusal as an error", async () => {
      const refusing = (code: number) =>
        gatewayWith({
          ticket: ticket(false),
          check_in: jest.fn().mockResolvedValue({ result: refused(code) }),
        });

      await expect(refusing(1005).checkIn(7)).resolves.toEqual({ transactionHash: null });
      await expect(refusing(1004).checkIn(7)).rejects.toEqual(
        new TicketContractError("check_in", 1004),
      );
    });

    it("lets a network failure through, to be retried", async () => {
      const failure = new Error("socket hang up");
      const signAndSend = jest.fn().mockRejectedValue(failure);

      await expect(
        gatewayWith({
          ticket: ticket(false),
          check_in: jest.fn().mockResolvedValue({ result: ok(null), signAndSend }),
        }).checkIn(7),
      ).rejects.toBe(failure);
    });
  });

  it("points the workers at the contract recorded by Caatinga", () => {
    const artifacts = JSON.parse(
      readFileSync(join(contractsDir, "caatinga.artifacts.json"), "utf8"),
    ) as { networks: { testnet: { contracts: { ticket: { contractId: string } } } } };
    const marker = JSON.parse(
      readFileSync(join(contractsDir, "bindings", "ticket", ".caatinga-bindings.json"), "utf8"),
    ) as { contractId: string };
    const envExample = readFileSync(join(repositoryRoot, ".env.example"), "utf8");
    const configured = /^STELLAR_TICKET_CONTRACT_ID=(\S+)$/m.exec(envExample)?.[1];

    const deployed = artifacts.networks.testnet.contracts.ticket.contractId;
    expect(configured).toBe(deployed);
    expect(marker.contractId).toBe(deployed);
  });
});
