import {
  Account,
  Asset,
  FeeBumpTransaction,
  Horizon,
  Keypair,
  Networks,
  NotFoundError,
  Operation,
  type Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import { StellarHorizonPaymentGateway } from "./stellar-payment.gateway";
import { UnexpectedPaymentError } from "./stellar-payment.types";
import { StellarProviderError } from "./stellar.types";

const producer = Keypair.random();
const sponsor = Keypair.random();
const issuer = Keypair.random().publicKey();
const usdb = new Asset("USDB", issuer);
const address = producer.publicKey();

const gateway = new StellarHorizonPaymentGateway({
  horizonUrl: "https://horizon-testnet.stellar.org",
  asset: { code: "USDB", issuer },
  payoutAddress: issuer,
  sponsorSecretKey: sponsor.secret(),
});

// How long BlindPay's transaction is valid, measured on Testnet (SPEC-011 §3).
const blindPayValiditySeconds = 30;

const payment = (change: Partial<Parameters<typeof Operation.payment>[0]> = {}) =>
  Operation.payment({ destination: issuer, asset: usdb, amount: "163.24", ...change });

function build(
  options: { operations?: ReturnType<typeof payment>[]; source?: string; seconds?: number } = {},
): Transaction {
  const builder = new TransactionBuilder(new Account(options.source ?? address, "41"), {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  });
  for (const operation of options.operations ?? [payment()]) {
    builder.addOperation(operation);
  }
  return builder.setTimeout(options.seconds ?? blindPayValiditySeconds).build();
}

const check = (transactionXdr: string) =>
  gateway.checkPayment({ transactionXdr, address, amountCents: 16_324n });
const sign = (hash: string, key = producer) =>
  `0x${key.sign(Buffer.from(hash, "hex")).toString("hex")}`;

describe("StellarHorizonPaymentGateway", () => {
  afterEach(() => jest.restoreAllMocks());

  it("accepts exactly the quoted payment, from the producer to BlindPay", () => {
    const transaction = build();
    expect(check(transaction.toXDR())).toEqual({
      transactionXdr: transaction.toXDR(),
      transactionHash: transaction.hash().toString("hex"),
    });
  });

  it("accepts it after the seconds BlindPay's answer takes to arrive", () => {
    expect(() => check(build({ seconds: 20 }).toXDR())).not.toThrow();
  });

  it.each([
    ["amount", () => build({ operations: [payment({ amount: "163.25" })] })],
    ["amount", () => build({ operations: [payment({ amount: "163.2400001" })] })],
    ["destination", () => build({ operations: [payment({ destination: address })] })],
    ["asset", () => build({ operations: [payment({ asset: Asset.native() })] })],
    ["asset", () => build({ operations: [payment({ asset: new Asset("USDB", address) })] })],
    ["operations", () => build({ operations: [payment(), payment()] })],
    [
      "operations",
      () => build({ operations: [Operation.accountMerge({ destination: issuer }) as never] }),
    ],
    ["operation_source", () => build({ operations: [payment({ source: issuer })] })],
    ["source", () => build({ source: sponsor.publicKey() })],
    ["validity", () => build({ seconds: 5 })],
    ["validity", () => build({ seconds: 0 })],
  ])("refuses a transaction with another %s", (reason, transaction) => {
    expect(() => check(transaction().toXDR())).toThrow(new UnexpectedPaymentError(reason));
  });

  it("refuses what is not a plain unsigned transaction", () => {
    const signed = build();
    signed.sign(producer);
    const envelope = TransactionBuilder.buildFeeBumpTransaction(
      sponsor,
      "1000",
      signed,
      Networks.TESTNET,
    );
    expect(() => check(signed.toXDR())).toThrow(new UnexpectedPaymentError("signatures"));
    expect(() => check(envelope.toXDR())).toThrow(new UnexpectedPaymentError("envelope"));
    expect(() => check("not-xdr")).toThrow(new UnexpectedPaymentError("envelope"));
  });

  it("seals the signed payment in an envelope whose fee Access pays", () => {
    const prepared = check(build().toXDR());
    const sealed = TransactionBuilder.fromXDR(
      gateway.sealPayment(prepared, address, sign(prepared.transactionHash)),
      Networks.TESTNET,
    ) as FeeBumpTransaction;

    expect(sealed).toBeInstanceOf(FeeBumpTransaction);
    expect(sealed.feeSource).toBe(sponsor.publicKey());
    expect(sponsor.verify(sealed.hash(), sealed.signatures[0]!.signature())).toBe(true);
    const inner = sealed.innerTransaction;
    expect(inner.hash().toString("hex")).toBe(prepared.transactionHash);
    expect(producer.verify(inner.hash(), inner.signatures[0]!.signature())).toBe(true);
  });

  it("refuses the signature of another key, and of another transaction", () => {
    const prepared = check(build().toXDR());
    const other = build({ operations: [payment({ amount: "1" })] })
      .hash()
      .toString("hex");
    for (const signature of [sign(prepared.transactionHash, sponsor), sign(other)]) {
      expect(() => gateway.sealPayment(prepared, address, signature)).toThrow(
        new UnexpectedPaymentError("signature"),
      );
    }
  });

  it("reads the balance in cents, rounded down", async () => {
    const load = jest.spyOn(Horizon.Server.prototype, "loadAccount");
    const balances = (balance: string) =>
      ({
        balances: [
          {
            asset_type: "credit_alphanum4",
            asset_code: "USDB",
            asset_issuer: address,
            balance: "9",
          },
          { asset_type: "credit_alphanum4", asset_code: "USDB", asset_issuer: issuer, balance },
          { asset_type: "native", balance: "0.0000000" },
        ],
      }) as never;
    load.mockResolvedValueOnce(balances("163.2499999"));
    await expect(gateway.getBalanceCents(address)).resolves.toBe(16_324n);
    load.mockResolvedValueOnce({ balances: [] } as never);
    await expect(gateway.getBalanceCents(address)).resolves.toBe(0n);
    load.mockRejectedValueOnce(new NotFoundError("missing", {} as never));
    await expect(gateway.getBalanceCents(address)).resolves.toBe(0n);
  });

  it("never reads a network failure as an empty balance", async () => {
    jest.spyOn(Horizon.Server.prototype, "loadAccount").mockRejectedValue(new Error("offline"));
    await expect(gateway.getBalanceCents(address)).rejects.toBeInstanceOf(StellarProviderError);
  });
});
