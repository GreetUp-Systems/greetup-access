-- When BlindPay said the Pix arrived, before delivering the money to the producer (SPEC-014 9E). The
-- status does not change with it: the tickets still wait for the delivery.
ALTER TABLE "purchases" ADD COLUMN "payment_received_at" TIMESTAMP(3);
