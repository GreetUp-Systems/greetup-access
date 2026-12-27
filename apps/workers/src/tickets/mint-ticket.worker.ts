import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { type Job, UnrecoverableError, Worker } from "bullmq";

import {
  MINT_TICKET_JOB,
  type MintTicketJobData,
  RECORD_CHECK_IN_JOB,
  type RecordCheckInJobData,
  TICKETS_QUEUE,
} from "../queues/queues";
import { MintTicketsService } from "./mint-tickets.service";
import { RecordCheckInService } from "./record-check-in.service";

/**
 * Consumes the tickets queue: mints and check-ins. Concurrency 1: the same platform account signs
 * both, so serial submissions avoid sequence-number conflicts.
 */
@Injectable()
export class MintTicketWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MintTicketWorker.name);
  private worker: Worker | undefined;

  constructor(
    private readonly redisUrl: string,
    private readonly mintTickets: MintTicketsService,
    private readonly recordCheckIns: RecordCheckInService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(TICKETS_QUEUE, (job) => this.process(job), {
      connection: { url: this.redisUrl, maxRetriesPerRequest: null },
      concurrency: 1,
    });
    this.worker.on("failed", (job, error) => {
      this.logger.error(
        `${job?.name ?? "job"} ${job?.id ?? ""} failed (attempt ${job?.attemptsMade ?? 0}): ${error.message}`,
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  async process(job: Job): Promise<string> {
    switch (job.name) {
      case MINT_TICKET_JOB: {
        const { purchaseId } = job.data as Partial<MintTicketJobData>;
        return this.mintTickets.mintPurchase(this.requireId(purchaseId));
      }
      case RECORD_CHECK_IN_JOB: {
        const { ticketId } = job.data as Partial<RecordCheckInJobData>;
        return this.recordCheckIns.record(this.requireId(ticketId));
      }
      default:
        throw new UnrecoverableError(`unknown_job:${job.name}`);
    }
  }

  private requireId(id: unknown): string {
    if (typeof id !== "string") {
      throw new UnrecoverableError("invalid_job_data");
    }
    return id;
  }
}
