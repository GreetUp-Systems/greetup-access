import { Inject, Injectable } from "@nestjs/common";
import { UnrecoverableError } from "bullmq";

import {
  TICKET_CONTRACT_GATEWAY,
  TicketContractError,
  type TicketContractGateway,
} from "../chain/ticket-contract.gateway";
import { RecordCheckInRepository } from "./record-check-in.repository";

export type RecordCheckInOutcome = "recorded" | "already_recorded";

/**
 * RecordCheckInJob (SPEC-009 §7). The person is already in: this only mirrors the entry on the
 * contract, and a repeated job converges to the same record.
 */
@Injectable()
export class RecordCheckInService {
  constructor(
    private readonly repository: RecordCheckInRepository,
    @Inject(TICKET_CONTRACT_GATEWAY) private readonly contract: TicketContractGateway,
  ) {}

  async record(ticketId: string): Promise<RecordCheckInOutcome> {
    const checkIn = await this.repository.find(ticketId);
    if (checkIn === null) {
      throw new UnrecoverableError("check_in_not_found");
    }
    if (checkIn.chainRecordedAt !== null) {
      return "already_recorded";
    }
    if (checkIn.tokenId === null) {
      throw new UnrecoverableError("ticket_without_token");
    }

    try {
      const { transactionHash } = await this.contract.checkIn(checkIn.tokenId);
      await this.repository.markRecorded(ticketId, transactionHash);
    } catch (error) {
      // A contract rejection will not change on retry; RPC and network failures will.
      if (error instanceof TicketContractError) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
    return "recorded";
  }
}
