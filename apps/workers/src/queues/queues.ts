// Queues and jobs fed by the OutboxRelay (SPEC-005 §10, D-15).
export const TICKETS_QUEUE = "tickets";
export const MINT_TICKET_JOB = "MintTicketJob";

export interface MintTicketJobData {
  purchaseId: string;
  outboxEventId: string;
}

// Same queue as the mint: one platform account signs both, one transaction at a time (SPEC-009 §7).
export const RECORD_CHECK_IN_JOB = "RecordCheckInJob";

export interface RecordCheckInJobData {
  ticketId: string;
  outboxEventId: string;
}

export const NOTIFICATIONS_QUEUE = "notifications";
export const SEND_TICKETS_READY_JOB = "SendTicketsReadyJob";

export interface SendTicketsReadyJobData {
  ticketId: string;
  outboxEventId: string;
}

export interface PublishOptions {
  /** BullMQ priority: jobs without one go first, then from the lowest number up. */
  priority?: number | undefined;
}

export interface QueuePublisher {
  /** Publishing twice with the same jobId must not create a second job. */
  publish(
    queue: string,
    jobName: string,
    data: object,
    jobId: string,
    options?: PublishOptions,
  ): Promise<void>;
}

export const QUEUE_PUBLISHER = Symbol("QUEUE_PUBLISHER");
