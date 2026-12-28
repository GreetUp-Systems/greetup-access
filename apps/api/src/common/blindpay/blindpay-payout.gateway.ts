import {
  type BlindPayPayout,
  type BlindPayPayoutGateway,
  type BlindPayPayoutQuote,
  type BlindPayPayoutQuoteInput,
  type BlindPayPayoutRate,
  isBlindPayPayoutStatus,
  payoutFailureReason,
} from "./blindpay-payout.types";
import { BlindPayHttpClient } from "./blindpay-http-client";
import { BlindPayProviderError } from "./blindpay.types";

const network = "stellar_testnet";
// Creating the payout waits for the Stellar network, a ledger or two.
const createPayoutTimeoutMs = 30_000;

export class BlindPayPayoutHttpGateway extends BlindPayHttpClient implements BlindPayPayoutGateway {
  async getPayoutRate(input: { token: string; amountCents: number }): Promise<BlindPayPayoutRate> {
    const operation = "get_payout_rate";
    const data = this.unwrap(
      await this.requestJson(this.path("/quotes/fx"), operation, {
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({
          from: input.token,
          to: "BRL",
          request_amount: input.amountCents,
          currency_type: "sender",
        }),
      }),
      operation,
    );
    return {
      commercialQuotation: this.requiredNumber(data, "commercial_quotation", operation),
      resultAmount: this.requiredNumber(data, "result_amount", operation),
    };
  }

  async getCustomerDocument(customerId: string): Promise<string | null> {
    const operation = "get_customer_document";
    const data = this.unwrap(
      await this.requestJson(this.path(`/customers/${encodeURIComponent(customerId)}`), operation, {
        method: "GET",
      }),
      operation,
    );
    return this.optionalString(data, "tax_id") ?? null;
  }

  async createPixAccount(
    input: { customerId: string; pixKey: string },
    idempotencyKey: string,
  ): Promise<{ id: string }> {
    const operation = "create_pix_account";
    const data = this.unwrap(
      await this.requestJson(
        this.path(`/customers/${encodeURIComponent(input.customerId)}/bank-accounts`),
        operation,
        {
          method: "POST",
          contentType: "application/json",
          idempotencyKey,
          body: JSON.stringify({ type: "pix", name: "Access", pix_key: input.pixKey }),
        },
      ),
      operation,
    );
    return { id: this.requiredId(data, "ba_", operation) };
  }

  async createPayoutQuote(
    input: BlindPayPayoutQuoteInput,
    idempotencyKey: string,
  ): Promise<BlindPayPayoutQuote> {
    const operation = "create_payout_quote";
    const data = this.unwrap(
      await this.requestJson(this.path("/quotes"), operation, {
        method: "POST",
        contentType: "application/json",
        idempotencyKey,
        // Without partner_fee_id: Access takes nothing from a withdrawal (SPEC-011 W4).
        body: JSON.stringify({
          bank_account_id: input.bankAccountId,
          currency_type: input.side,
          cover_fees: input.side === "receiver",
          request_amount: input.requestAmountCents,
          network,
          token: input.token,
        }),
      }),
      operation,
    );
    return {
      id: this.requiredId(data, "qu_", operation),
      expiresAt: new Date(this.requiredNumber(data, "expires_at", operation)),
      senderAmount: this.requiredNumber(data, "sender_amount", operation),
      receiverAmount: this.requiredNumber(data, "receiver_amount", operation),
      commercialQuotation: this.requiredNumber(data, "commercial_quotation", operation),
      blindpayQuotation: this.requiredNumber(data, "blindpay_quotation", operation),
    };
  }

  async prepareStellarPayout(input: { quoteId: string; address: string }): Promise<string> {
    const operation = "prepare_stellar_payout";
    const data = this.unwrap(
      await this.requestJson(this.path("/payouts/stellar/authorize"), operation, {
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ quote_id: input.quoteId, sender_wallet_address: input.address }),
      }),
      operation,
    );
    // Despite the name, BlindPay sends the whole transaction here (measured on 28/12/2026).
    return this.requiredString(data, "transaction_hash", operation);
  }

  async createStellarPayout(
    input: { quoteId: string; address: string; signedTransaction: string },
    idempotencyKey: string,
  ): Promise<BlindPayPayout> {
    const operation = "create_stellar_payout";
    return this.toPayout(
      this.unwrap(
        await this.requestJson(this.path("/payouts/stellar"), operation, {
          method: "POST",
          contentType: "application/json",
          idempotencyKey,
          timeoutMs: createPayoutTimeoutMs,
          body: JSON.stringify({
            quote_id: input.quoteId,
            signed_transaction: input.signedTransaction,
            sender_wallet_address: input.address,
          }),
        }),
        operation,
      ),
      operation,
    );
  }

  async getPayout(payoutId: string): Promise<BlindPayPayout> {
    const operation = "get_payout";
    return this.toPayout(
      this.unwrap(
        await this.requestJson(this.path(`/payouts/${encodeURIComponent(payoutId)}`), operation, {
          method: "GET",
        }),
        operation,
      ),
      operation,
    );
  }

  async findPayoutByQuote(customerId: string, quoteId: string): Promise<BlindPayPayout | null> {
    const operation = "find_payout";
    const response = await this.requestJson(
      this.path(`/payouts?limit=50&customer_id=${encodeURIComponent(customerId)}`),
      operation,
      { method: "GET" },
    );
    const list = Array.isArray(response) ? response : this.asObject(response, operation).data;
    if (!Array.isArray(list)) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    const found: unknown = list.find(
      (payout: unknown) => this.optionalString(payout, "quote_id") === quoteId,
    );
    return found === undefined ? null : this.toPayout(this.asObject(found, operation), operation);
  }

  private toPayout(data: Record<string, unknown>, operation: string): BlindPayPayout {
    const status = data.status;
    if (!isBlindPayPayoutStatus(status)) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    const updatedAt = new Date(this.optionalString(data, "updated_at") ?? Number.NaN);
    return {
      id: this.requiredId(data, "po_", operation),
      status,
      updatedAt: Number.isNaN(updatedAt.getTime()) ? null : updatedAt,
      failureReason: payoutFailureReason(data),
    };
  }

  private requiredId(data: Record<string, unknown>, prefix: string, operation: string): string {
    const id = this.requiredString(data, "id", operation);
    if (!id.startsWith(prefix)) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return id;
  }

  private path(suffix: string): string {
    return `/instances/${this.options.instanceId}${suffix}`;
  }
}
