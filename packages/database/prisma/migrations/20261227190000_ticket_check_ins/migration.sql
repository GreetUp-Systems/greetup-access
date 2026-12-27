-- SPEC-009 9A: the entry at the event. One row per ticket, never changed or removed by the API.

CREATE TYPE "TicketCheckInMethod" AS ENUM ('qr', 'code');

CREATE TABLE "ticket_check_ins" (
  "id" UUID NOT NULL,
  "ticket_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "producer_id" UUID NOT NULL,
  "attempt_id" UUID NOT NULL,
  "method" "TicketCheckInMethod" NOT NULL,
  "checked_in_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "chain_tx_hash" VARCHAR(64),
  "chain_recorded_at" TIMESTAMPTZ(3),

  CONSTRAINT "ticket_check_ins_pkey" PRIMARY KEY ("id")
);

-- The rule itself (RN-002): a ticket enters once, whatever the number of readers.
CREATE UNIQUE INDEX "ticket_check_ins_ticket_id_key" ON "ticket_check_ins"("ticket_id");
CREATE INDEX "ticket_check_ins_event_id_checked_in_at_idx"
  ON "ticket_check_ins"("event_id", "checked_in_at");

-- The door reads the tickets of one event every few seconds.
CREATE INDEX "tickets_event_id_idx" ON "tickets"("event_id");

ALTER TABLE "ticket_check_ins"
  ADD CONSTRAINT "ticket_check_ins_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ticket_check_ins_event_id_fkey"
  FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ticket_check_ins_producer_id_fkey"
  FOREIGN KEY ("producer_id") REFERENCES "producer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ticket_check_ins" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_check_ins" FORCE ROW LEVEL SECURITY;

CREATE POLICY "ticket_check_ins_producer_read"
  ON "ticket_check_ins" FOR SELECT TO access_app_runtime
  USING ("producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid);

-- The holder sees that their own ticket was used.
CREATE POLICY "ticket_check_ins_owner_read"
  ON "ticket_check_ins" FOR SELECT TO access_app_runtime
  USING (
    EXISTS (
      SELECT 1
      FROM "tickets"
      WHERE "tickets"."id" = "ticket_check_ins"."ticket_id"
        AND "tickets"."owner_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );

-- Only an issued ticket of the same event and producer enters, and only the worker writes the
-- chain columns.
CREATE POLICY "ticket_check_ins_producer_insert"
  ON "ticket_check_ins" FOR INSERT TO access_app_runtime
  WITH CHECK (
    "producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid
    AND "chain_tx_hash" IS NULL
    AND "chain_recorded_at" IS NULL
    AND EXISTS (
      SELECT 1
      FROM "tickets"
      WHERE "tickets"."id" = "ticket_check_ins"."ticket_id"
        AND "tickets"."event_id" = "ticket_check_ins"."event_id"
        AND "tickets"."producer_id" = "ticket_check_ins"."producer_id"
        AND "tickets"."status" = 'issued'
    )
  );

CREATE POLICY "ticket_check_ins_worker_read"
  ON "ticket_check_ins" FOR SELECT TO access_worker USING (true);

CREATE POLICY "ticket_check_ins_worker_record"
  ON "ticket_check_ins" FOR UPDATE TO access_worker
  USING ("chain_recorded_at" IS NULL)
  WITH CHECK ("chain_recorded_at" IS NOT NULL);

GRANT USAGE ON TYPE "TicketCheckInMethod" TO access_app_runtime, access_worker;
GRANT SELECT, INSERT ON TABLE "ticket_check_ins" TO access_app_runtime;
GRANT SELECT ON TABLE "ticket_check_ins" TO access_worker;
GRANT UPDATE ("chain_tx_hash", "chain_recorded_at") ON TABLE "ticket_check_ins" TO access_worker;
