-- SPEC-019 19A: who uses each ticket, informed before the payment. Personal data: it stays here,
-- never on the chain nor at BlindPay (RN-010).

ALTER TABLE "events" ADD COLUMN "requires_holder_document" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ticket_holders" (
  "id" UUID NOT NULL,
  "purchase_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "position" INTEGER NOT NULL,
  "first_name" VARCHAR(60) NOT NULL,
  "last_name" VARCHAR(80) NOT NULL,
  "email" VARCHAR(320) NOT NULL,
  "document" VARCHAR(11),
  "ticket_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "replaced_at" TIMESTAMPTZ(3),

  CONSTRAINT "ticket_holders_pkey" PRIMARY KEY ("id")
);

-- One current holder per ticket of the order; the replaced ones stay as history (T8).
CREATE UNIQUE INDEX "ticket_holders_current_position_key"
  ON "ticket_holders"("purchase_id", "position") WHERE "replaced_at" IS NULL;
CREATE UNIQUE INDEX "ticket_holders_current_ticket_key"
  ON "ticket_holders"("ticket_id") WHERE "replaced_at" IS NULL;
-- The same CPF once per event (T5).
CREATE UNIQUE INDEX "ticket_holders_current_document_key"
  ON "ticket_holders"("event_id", "document")
  WHERE "replaced_at" IS NULL AND "document" IS NOT NULL;

ALTER TABLE "ticket_holders"
  ADD CONSTRAINT "ticket_holders_purchase_id_fkey"
  FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ticket_holders_event_id_fkey"
  FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ticket_holders_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ticket_holders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_holders" FORCE ROW LEVEL SECURITY;

-- The buyer reads and writes the holders of their own orders. The producer has no policy here: the
-- door reads event_ticket_holders(), which never returns a whole CPF.
CREATE POLICY "ticket_holders_buyer_read"
  ON "ticket_holders" FOR SELECT TO access_app_runtime
  USING (
    EXISTS (
      SELECT 1
      FROM "purchases"
      WHERE "purchases"."id" = "ticket_holders"."purchase_id"
        AND "purchases"."buyer_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );

-- Before the payment, for a place of the order; after it, for a ticket that has not entered.
CREATE POLICY "ticket_holders_buyer_insert"
  ON "ticket_holders" FOR INSERT TO access_app_runtime
  WITH CHECK (
    "replaced_at" IS NULL
    AND EXISTS (
      SELECT 1
      FROM "purchases"
      WHERE "purchases"."id" = "ticket_holders"."purchase_id"
        AND "purchases"."event_id" = "ticket_holders"."event_id"
        AND "purchases"."buyer_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND "ticket_holders"."position" BETWEEN 1 AND "purchases"."quantity"
        AND ("ticket_holders"."ticket_id" IS NOT NULL OR "purchases"."status" = 'initiated')
    )
    AND (
      "ticket_id" IS NULL
      OR EXISTS (
        SELECT 1
        FROM "tickets"
        WHERE "tickets"."id" = "ticket_holders"."ticket_id"
          AND "tickets"."purchase_id" = "ticket_holders"."purchase_id"
          AND "tickets"."owner_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
          AND NOT EXISTS (
            SELECT 1
            FROM "ticket_check_ins"
            WHERE "ticket_check_ins"."ticket_id" = "tickets"."id"
          )
      )
    )
  );

CREATE POLICY "ticket_holders_buyer_delete"
  ON "ticket_holders" FOR DELETE TO access_app_runtime
  USING (
    "ticket_id" IS NULL
    AND EXISTS (
      SELECT 1
      FROM "purchases"
      WHERE "purchases"."id" = "ticket_holders"."purchase_id"
        AND "purchases"."buyer_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND "purchases"."status" = 'initiated'
    )
  );

-- The only change to a holder is to be replaced, once.
CREATE POLICY "ticket_holders_buyer_replace"
  ON "ticket_holders" FOR UPDATE TO access_app_runtime
  USING (
    "replaced_at" IS NULL
    AND EXISTS (
      SELECT 1
      FROM "tickets"
      WHERE "tickets"."id" = "ticket_holders"."ticket_id"
        AND "tickets"."owner_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND NOT EXISTS (
          SELECT 1
          FROM "ticket_check_ins"
          WHERE "ticket_check_ins"."ticket_id" = "tickets"."id"
        )
    )
  )
  WITH CHECK ("replaced_at" IS NOT NULL);

GRANT SELECT, INSERT, DELETE ON TABLE "ticket_holders" TO access_app_runtime;
GRANT UPDATE ("replaced_at") ON TABLE "ticket_holders" TO access_app_runtime;

-- The confirmation of the payment gives each ticket to the holder of its place, without reading who
-- they are.
CREATE POLICY "ticket_holders_verified_webhook_read"
  ON "ticket_holders" FOR SELECT TO access_blindpay_webhook USING (true);

CREATE POLICY "ticket_holders_verified_webhook_assign"
  ON "ticket_holders" FOR UPDATE TO access_blindpay_webhook
  USING ("ticket_id" IS NULL AND "replaced_at" IS NULL)
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM "tickets"
      WHERE "tickets"."id" = "ticket_holders"."ticket_id"
        AND "tickets"."purchase_id" = "ticket_holders"."purchase_id"
    )
  );

GRANT SELECT ("id", "purchase_id", "position", "ticket_id", "replaced_at"), UPDATE ("ticket_id")
  ON TABLE "ticket_holders" TO access_blindpay_webhook;

-- What needs rows of other tenants runs in SECURITY DEFINER functions of the checkout role, as the
-- reservation does. It may read holders and erase a CPF, nothing else.
CREATE POLICY "ticket_holders_checkout_read"
  ON "ticket_holders" FOR SELECT TO access_checkout USING (true);

CREATE POLICY "ticket_holders_checkout_erase_document"
  ON "ticket_holders" FOR UPDATE TO access_checkout USING (true) WITH CHECK ("document" IS NULL);

GRANT SELECT, UPDATE ("document") ON TABLE "ticket_holders" TO access_checkout;

-- The current holders of tickets of the producer in context, with the CPF masked: enough to compare
-- with a document in hand (T7).
CREATE FUNCTION "event_ticket_holders"(p_ticket_ids UUID[])
RETURNS TABLE (
  holder_ticket_id UUID,
  holder_id UUID,
  holder_first_name TEXT,
  holder_last_name TEXT,
  holder_email TEXT,
  holder_document_masked TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    h."ticket_id",
    h."id",
    h."first_name",
    h."last_name",
    h."email",
    '•••.' || substr(h."document", 4, 3) || '.' || substr(h."document", 7, 3) || '-••'
  FROM "ticket_holders" h
  JOIN "events" e ON e."id" = h."event_id"
  WHERE h."ticket_id" = ANY (p_ticket_ids)
    AND h."replaced_at" IS NULL
    AND e."producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid;
$$;

-- An order that lapsed or failed does not keep a CPF taken in the event. Someone else's waits one
-- minute more than the reservation, for a Pix that was being created when it ended.
CREATE FUNCTION "release_lapsed_holder_documents"(p_event_id UUID, p_documents TEXT[])
RETURNS VOID
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE "ticket_holders" h
  SET "document" = NULL
  FROM "purchases" p
  WHERE p."id" = h."purchase_id"
    AND h."event_id" = p_event_id
    AND h."document" = ANY (p_documents)
    AND h."replaced_at" IS NULL
    AND h."ticket_id" IS NULL
    AND (
      p."status" IN ('payment_failed', 'payment_refunded')
      OR (
        p."status" = 'initiated'
        AND p."created_at" <= LOCALTIMESTAMP - CASE
          WHEN p."buyer_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
            THEN INTERVAL '10 minutes'
          ELSE INTERVAL '11 minutes'
        END
      )
    );
$$;

-- The producer stopped asking for the CPF: the ones already given are erased, history included (T6).
CREATE FUNCTION "erase_event_holder_documents"(p_event_id UUID)
RETURNS VOID
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE "ticket_holders" h
  SET "document" = NULL
  FROM "events" e
  WHERE e."id" = h."event_id"
    AND e."id" = p_event_id
    AND e."producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid
    AND h."document" IS NOT NULL;
$$;

ALTER FUNCTION "event_ticket_holders"(UUID[]) OWNER TO access_checkout;
ALTER FUNCTION "release_lapsed_holder_documents"(UUID, TEXT[]) OWNER TO access_checkout;
ALTER FUNCTION "erase_event_holder_documents"(UUID) OWNER TO access_checkout;
REVOKE ALL ON FUNCTION "event_ticket_holders"(UUID[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION "release_lapsed_holder_documents"(UUID, TEXT[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION "erase_event_holder_documents"(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "event_ticket_holders"(UUID[]) TO access_app_runtime;
GRANT EXECUTE ON FUNCTION "release_lapsed_holder_documents"(UUID, TEXT[]) TO access_app_runtime;
GRANT EXECUTE ON FUNCTION "erase_event_holder_documents"(UUID) TO access_app_runtime;
