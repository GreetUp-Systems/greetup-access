import { UnrecoverableError } from "bullmq";

import { TicketContractError, type TicketContractGateway } from "../chain/ticket-contract.gateway";
import { type RecordCheckInRepository } from "./record-check-in.repository";
import { RecordCheckInService } from "./record-check-in.service";

describe("RecordCheckInService", () => {
  let repository: jest.Mocked<Pick<RecordCheckInRepository, "find" | "markRecorded">>;
  let contract: jest.Mocked<Pick<TicketContractGateway, "checkIn">>;
  let service: RecordCheckInService;

  beforeEach(() => {
    repository = {
      find: jest.fn().mockResolvedValue({ tokenId: 7, chainRecordedAt: null }),
      markRecorded: jest.fn().mockResolvedValue(undefined),
    };
    contract = { checkIn: jest.fn().mockResolvedValue({ transactionHash: "h".repeat(64) }) };
    service = new RecordCheckInService(
      repository as unknown as RecordCheckInRepository,
      contract as unknown as TicketContractGateway,
    );
  });

  it("records the entry on the contract and keeps the transaction", async () => {
    await expect(service.record("t1")).resolves.toBe("recorded");

    expect(contract.checkIn).toHaveBeenCalledWith(7);
    expect(repository.markRecorded).toHaveBeenCalledWith("t1", "h".repeat(64));
  });

  it("closes the record of an entry the contract already had", async () => {
    contract.checkIn.mockResolvedValue({ transactionHash: null });

    await expect(service.record("t1")).resolves.toBe("recorded");
    expect(repository.markRecorded).toHaveBeenCalledWith("t1", null);
  });

  it("does nothing on a repeated job", async () => {
    repository.find.mockResolvedValue({ tokenId: 7, chainRecordedAt: new Date() });

    await expect(service.record("t1")).resolves.toBe("already_recorded");
    expect(contract.checkIn).not.toHaveBeenCalled();
  });

  it("fails for good on a contract refusal or missing data", async () => {
    contract.checkIn.mockRejectedValue(new TicketContractError("check_in", 1004));
    await expect(service.record("t1")).rejects.toBeInstanceOf(UnrecoverableError);
    expect(repository.markRecorded).not.toHaveBeenCalled();

    repository.find.mockResolvedValue({ tokenId: null, chainRecordedAt: null });
    await expect(service.record("t1")).rejects.toThrow("ticket_without_token");

    repository.find.mockResolvedValue(null);
    await expect(service.record("t1")).rejects.toThrow("check_in_not_found");
  });

  it("lets a network failure be retried", async () => {
    const failure = new Error("socket hang up");
    contract.checkIn.mockRejectedValue(failure);

    await expect(service.record("t1")).rejects.toBe(failure);
    expect(repository.markRecorded).not.toHaveBeenCalled();
  });
});
