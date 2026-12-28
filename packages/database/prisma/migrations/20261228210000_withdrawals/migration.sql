-- SPEC-011 11A: the withdrawal by Pix. The balance is never stored: it is read from the network (W2).

-- The producer's own CPF as the Pix key (W1): BlindPay's id and what the screen shows of the number.
ALTER TABLE "blindpay_customers"
  ADD COLUMN "external_bank_account_id" TEXT,
  ADD COLUMN "pix_document_masked" VARCHAR(14);

CREATE UNIQUE INDEX "blindpay_customers_external_bank_account_id_key"
  ON "blindpay_customers"("external_bank_account_id");

ALTER TABLE "blindpay_customers"
  ADD CONSTRAINT "blindpay_customers_pix_account_check"
  CHECK (
    ("external_bank_account_id" IS NULL) = ("pix_document_masked" IS NULL)
    AND "pix_document_masked" ~ '^•••\.\d{3}\.\d{3}-••$'
  );

CREATE TYPE "WithdrawalStatus" AS ENUM (
  'quoted',
  'signing',
  'submitting',
  'processing',
  'on_hold',
  'completed',
  'failed',
  'refunded',
  'not_sent'
);

CREATE TABLE "withdrawals" (
  "id" UUID NOT NULL,
  "producer_id" UUID NOT NULL,
  "blindpay_customer_id" UUID NOT NULL,
  "status" "WithdrawalStatus" NOT NULL DEFAULT 'quoted',
  "external_quote_id" TEXT NOT NULL,
  "quote_expires_at" TIMESTAMPTZ(3) NOT NULL,
  "sender_amount" BIGINT NOT NULL,
  "receiver_amount" BIGINT NOT NULL,
  "commercial_rate" DECIMAL(20, 10) NOT NULL,
  "blindpay_rate" DECIMAL(20, 10) NOT NULL,
  "prepared_envelope_xdr" TEXT,
  "signed_envelope_xdr" TEXT,
  "transaction_hash" VARCHAR(64),
  "external_payout_id" TEXT,
  "failure_code" VARCHAR(80),
  "provider_updated_at" TIMESTAMPTZ(3),
  "submitted_at" TIMESTAMPTZ(3),
  "settled_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "withdrawals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "withdrawals_amounts_check" CHECK ("sender_amount" > 0 AND "receiver_amount" > 0),
  -- Whatever left for BlindPay has what is needed to ask for it again and to find it.
  CONSTRAINT "withdrawals_sent_check" CHECK (
    "status" IN ('quoted', 'signing')
    OR (
      "signed_envelope_xdr" IS NOT NULL
      AND "transaction_hash" IS NOT NULL
      AND "submitted_at" IS NOT NULL
    )
  )
);

CREATE UNIQUE INDEX "withdrawals_external_quote_id_key" ON "withdrawals"("external_quote_id");
CREATE UNIQUE INDEX "withdrawals_transaction_hash_key" ON "withdrawals"("transaction_hash");
CREATE UNIQUE INDEX "withdrawals_external_payout_id_key" ON "withdrawals"("external_payout_id");
CREATE INDEX "withdrawals_producer_id_created_at_idx" ON "withdrawals"("producer_id", "created_at");

-- The rule itself (W9): one withdrawal at a time until BlindPay takes or refuses it.
CREATE UNIQUE INDEX "withdrawals_one_open_per_producer"
  ON "withdrawals"("producer_id") WHERE "status" IN ('quoted', 'signing', 'submitting');

ALTER TABLE "withdrawals"
  ADD CONSTRAINT "withdrawals_producer_id_fkey"
  FOREIGN KEY ("producer_id") REFERENCES "producer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "withdrawals_blindpay_customer_id_fkey"
  FOREIGN KEY ("blindpay_customer_id") REFERENCES "blindpay_customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "withdrawals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "withdrawals" FORCE ROW LEVEL SECURITY;

CREATE POLICY "withdrawals_producer_read"
  ON "withdrawals" FOR SELECT TO access_app_runtime
  USING ("producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid);

CREATE POLICY "withdrawals_producer_insert"
  ON "withdrawals" FOR INSERT TO access_app_runtime
  WITH CHECK (
    "producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid
    AND "status" = 'quoted'
    AND EXISTS (
      SELECT 1
      FROM "blindpay_customers"
      WHERE "blindpay_customers"."id" = "withdrawals"."blindpay_customer_id"
        AND "blindpay_customers"."producer_id" = "withdrawals"."producer_id"
        AND "blindpay_customers"."external_bank_account_id" IS NOT NULL
    )
  );

CREATE POLICY "withdrawals_producer_update"
  ON "withdrawals" FOR UPDATE TO access_app_runtime
  USING ("producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid)
  WITH CHECK ("producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid);

-- A quote nobody signed is replaced by the next one; anything signed stays.
CREATE POLICY "withdrawals_producer_discard"
  ON "withdrawals" FOR DELETE TO access_app_runtime
  USING (
    "producer_id" = NULLIF(current_setting('app.current_producer_id', true), '')::uuid
    AND "status" IN ('quoted', 'signing')
  );

CREATE POLICY "withdrawals_verified_webhook_read"
  ON "withdrawals" FOR SELECT TO access_blindpay_webhook USING (true);

CREATE POLICY "withdrawals_verified_webhook_update"
  ON "withdrawals" FOR UPDATE TO access_blindpay_webhook
  USING ("status" NOT IN ('quoted', 'signing'))
  WITH CHECK ("status" NOT IN ('quoted', 'signing', 'submitting', 'not_sent'));

GRANT USAGE ON TYPE "WithdrawalStatus" TO access_app_runtime, access_blindpay_webhook;

-- The amounts, the quote and the owner of a withdrawal never change after it is quoted.
GRANT SELECT, INSERT, DELETE ON TABLE "withdrawals" TO access_app_runtime;
GRANT UPDATE (
  "status", "prepared_envelope_xdr", "signed_envelope_xdr", "transaction_hash",
  "external_payout_id", "failure_code", "provider_updated_at", "submitted_at", "settled_at",
  "updated_at"
) ON TABLE "withdrawals" TO access_app_runtime;

GRANT SELECT (
  "id", "status", "external_quote_id", "external_payout_id", "provider_updated_at", "settled_at"
) ON TABLE "withdrawals" TO access_blindpay_webhook;
GRANT UPDATE (
  "status", "external_payout_id", "failure_code", "provider_updated_at", "settled_at", "updated_at"
) ON TABLE "withdrawals" TO access_blindpay_webhook;
