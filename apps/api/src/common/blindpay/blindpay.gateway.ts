import { Logger } from "@nestjs/common";

import { describeRefusal, refusalCode } from "./blindpay-refusal";
import {
  annualRevenues,
  BlindPayAmountOutOfRangeError,
  type BlindPayCreatedCustomer,
  type BlindPayBlockchainWallet,
  type BlindPayCustomerAttempt,
  type BlindPayCustomerDraft,
  type BlindPayCustomerKyc,
  type BlindPayCustomerStatus,
  blindPayCustomerStatuses,
  type BlindPayGateway,
  type BlindPayKycStatusValue,
  type BlindPayKycWarning,
  type BlindPayPayin,
  type BlindPayPayinQuote,
  type BlindPayPayinQuoteInput,
  BlindPayProviderError,
  type BlindPayRfi,
  type BlindPayRfiAnswers,
  type BlindPayTermsSession,
  type BlindPayUploadedDocument,
  fundsSources,
  monthlyVolumes,
  occupations,
  proofOfAddressTypes,
  wealthSources,
} from "./blindpay.types";

interface BlindPayHttpGatewayOptions {
  apiKey: string;
  instanceId: string;
  baseUrl: string;
  timeoutMs: number;
}

interface RequestOptions {
  method: "GET" | "POST";
  body?: string | FormData;
  contentType?: string;
  idempotencyKey?: string;
  allowNotFound?: boolean;
  /** Instead of the configured timeout, for an operation that waits for the network. */
  timeoutMs?: number;
}

/**
 * What the producer's wallet is for, which the Central Bank rules ask of every wallet that receives
 * a Pix: from 25/12/2026 BlindPay refuses the payin quote without it (SPEC-003 §9). The producer
 * holds the wallet (D-28), receives for tickets and withdraws to their own bank account.
 */
const walletDeclaration = {
  owner_type: "self_custody",
  payin_purpose: "other_services",
  payout_purpose: "transfer_between_own_accounts",
} as const;

export class BlindPayHttpGateway implements BlindPayGateway {
  private readonly logger = new Logger(BlindPayHttpGateway.name);

  constructor(private readonly options: BlindPayHttpGatewayOptions) {}

  async createTermsOfServiceUrl(input: {
    idempotencyKey: string;
    redirectUrl: string;
  }): Promise<BlindPayTermsSession> {
    const response = await this.requestJson(
      `/e/instances/${this.options.instanceId}/tos`,
      "create_terms_session",
      {
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({
          idempotency_key: input.idempotencyKey,
          customer_id: null,
          redirect_url: input.redirectUrl,
        }),
      },
    );
    const data = this.unwrap(response, "create_terms_session");
    const url = this.requiredString(data, "url", "create_terms_session");
    const parsedUrl = this.parseHttpsUrl(url, "create_terms_session");

    if (parsedUrl.hostname !== "app.blindpay.com") {
      throw new BlindPayProviderError("create_terms_session_invalid_response", true);
    }

    return { url: parsedUrl.toString() };
  }

  async uploadDocument(
    input: { filename: string; mimeType: string; content: Buffer },
    idempotencyKey: string,
  ): Promise<BlindPayUploadedDocument> {
    const form = new FormData();
    form.append("bucket", "onboarding");
    form.append("file", new Blob([input.content], { type: input.mimeType }), input.filename);

    const response = await this.requestJson(
      `/upload?instance_id=${encodeURIComponent(this.options.instanceId)}`,
      "upload_document",
      { method: "POST", body: form, idempotencyKey },
    );
    const data = this.unwrap(response, "upload_document");
    const fileUrl = this.requiredString(data, "file_url", "upload_document");
    const parsedUrl = this.parseHttpsUrl(fileUrl, "upload_document");

    if (parsedUrl.hostname !== "files.blindpay.com") {
      throw new BlindPayProviderError("upload_document_invalid_response", true);
    }

    return { fileUrl: parsedUrl.toString() };
  }

  async createCustomer(
    input: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<BlindPayCreatedCustomer> {
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/customers`,
      "create_customer",
      {
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify(input),
        idempotencyKey,
      },
    );
    // The response carries only the customer id; the KYC status is read separately.
    const data = this.unwrap(response, "create_customer");
    const id = this.requiredString(data, "id", "create_customer");
    if (!id.startsWith("re_")) {
      throw new BlindPayProviderError("create_customer_invalid_response", true);
    }

    return { id };
  }

  async getCustomerKyc(customerId: string): Promise<BlindPayCustomerKyc> {
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/customers/${encodeURIComponent(customerId)}`,
      "get_customer",
      { method: "GET" },
    );
    const data = this.unwrap(response, "get_customer");
    const kycStatus = this.requiredString(data, "kyc_status", "get_customer");
    if (
      !(
        ["verifying", "approved", "rejected", "compliance_request", "approved_rfi"] as string[]
      ).includes(kycStatus)
    ) {
      throw new BlindPayProviderError("get_customer_invalid_response", true);
    }

    // updated_at is optional in BlindPay's OpenAPI; without it the status has no version.
    const updatedAt = new Date(this.optionalString(data, "updated_at") ?? "");
    return {
      kycStatus: kycStatus as BlindPayKycStatusValue,
      updatedAt: Number.isNaN(updatedAt.getTime()) ? null : updatedAt,
    };
  }

  async getCustomerAttempt(customerId: string): Promise<BlindPayCustomerAttempt> {
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/customers/${encodeURIComponent(customerId)}`,
      "get_customer",
      { method: "GET" },
    );
    const data = this.unwrap(response, "get_customer");
    const status = this.requiredString(data, "kyc_status", "get_customer");
    if (!(blindPayCustomerStatuses as readonly string[]).includes(status)) {
      throw new BlindPayProviderError("get_customer_invalid_response", true);
    }

    return {
      status: status as BlindPayCustomerStatus,
      warnings: this.toKycWarnings(data.kyc_warnings),
      draft: this.toCustomerDraft(data),
    };
  }

  async getOpenRfi(customerId: string): Promise<BlindPayRfi | null> {
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/customers/${encodeURIComponent(customerId)}/rfi`,
      "get_rfi",
      { method: "GET", allowNotFound: true },
    );

    if (response === null) {
      return null;
    }

    return this.toRfi(this.unwrap(response, "get_rfi"));
  }

  async submitRfi(
    customerId: string,
    answers: BlindPayRfiAnswers,
    idempotencyKey: string,
  ): Promise<void> {
    await this.requestJson(
      `/instances/${this.options.instanceId}/customers/${encodeURIComponent(customerId)}/rfi`,
      "submit_rfi",
      {
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify(answers),
        idempotencyKey,
      },
    );
  }

  async registerExternalStellarWallet(
    input: { customerId: string; address: string; name: string },
    idempotencyKey: string,
  ): Promise<BlindPayBlockchainWallet> {
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/customers/${encodeURIComponent(input.customerId)}/blockchain-wallets`,
      "register_stellar_wallet",
      {
        method: "POST",
        contentType: "application/json",
        idempotencyKey,
        body: JSON.stringify({
          name: input.name,
          network: "stellar_testnet",
          is_account_abstraction: true,
          address: input.address,
          ...walletDeclaration,
        }),
      },
    );
    const data = this.unwrap(response, "register_stellar_wallet");
    const id = this.requiredString(data, "id", "register_stellar_wallet");
    const address = this.requiredString(data, "address", "register_stellar_wallet");
    const network = this.requiredString(data, "network", "register_stellar_wallet");

    if (!id.startsWith("bw_") || address !== input.address || network !== "stellar_testnet") {
      throw new BlindPayProviderError("register_stellar_wallet_invalid_response", true);
    }

    return { id, address, network };
  }

  async releaseTestWallet(address: string): Promise<void> {
    const operation = "release_test_wallet";
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/mint-usdb-stellar`,
      operation,
      {
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ address, amount: "10" }),
        // BlindPay answers after two Stellar transactions: the release and the payment.
        timeoutMs: 30_000,
      },
    );
    if (this.unwrap(response, operation).success !== true) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
  }

  // Pix payin quote without payer_rules: the buyer never informs a CPF (SPEC-005 §3).
  async createPayinQuote(
    input: BlindPayPayinQuoteInput,
    idempotencyKey: string,
  ): Promise<BlindPayPayinQuote> {
    const operation = "create_payin_quote";
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/payin-quotes`,
      operation,
      {
        method: "POST",
        contentType: "application/json",
        idempotencyKey,
        body: JSON.stringify({
          blockchain_wallet_id: input.blockchainWalletId,
          currency_type: "sender",
          cover_fees: true,
          request_amount: input.requestAmountCents,
          payment_method: "pix",
          token: input.token,
          ...(input.partnerFeeId === undefined ? {} : { partner_fee_id: input.partnerFeeId }),
        }),
      },
    );
    const data = this.unwrap(response, operation);
    const expiresAt = this.requiredNumber(data, "expires_at", operation);

    return {
      id: this.requiredString(data, "id", operation),
      expiresAt: new Date(expiresAt),
      senderAmount: this.requiredNumber(data, "sender_amount", operation),
      receiverAmount: this.requiredNumber(data, "receiver_amount", operation),
      commercialQuotation: this.requiredNumber(data, "commercial_quotation", operation),
      blindpayQuotation: this.requiredNumber(data, "blindpay_quotation", operation),
      flatFee: this.optionalNumber(data, "flat_fee") ?? 0,
      partnerFeeAmount: this.optionalNumber(data, "partner_fee_amount") ?? 0,
    };
  }

  async createPayin(quoteId: string, idempotencyKey: string): Promise<BlindPayPayin> {
    const operation = "create_payin";
    const response = await this.requestJson(
      `/instances/${this.options.instanceId}/payins/evm`,
      operation,
      {
        method: "POST",
        contentType: "application/json",
        idempotencyKey,
        body: JSON.stringify({ payin_quote_id: quoteId }),
      },
    );
    const data = this.unwrap(response, operation);
    const id = this.requiredString(data, "id", operation);
    if (!id.startsWith("pi_")) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }

    return {
      id,
      status: this.requiredString(data, "status", operation),
      pixCode: this.requiredString(data, "pix_code", operation),
    };
  }

  // "The amount in USD is $2.1. It should be between $10 and $10000" (measured on 05/10/2026).
  private amountOutOfRange(
    status: number,
    payload: unknown,
  ): "below_minimum" | "above_maximum" | undefined {
    const message = this.optionalString(payload, "message");
    const match =
      status === 400 && message !== undefined
        ? /^The amount in USD is \$([\d.]+)\. It should be between \$([\d.]+) and \$([\d.]+)$/.exec(
            message,
          )
        : null;
    if (match === null) {
      return undefined;
    }
    const [amount, minimum, maximum] = match.slice(1).map(Number) as [number, number, number];
    if (amount < minimum) {
      return "below_minimum";
    }
    return amount > maximum ? "above_maximum" : undefined;
  }

  private async requestJson(
    path: string,
    operation: string,
    options: RequestOptions,
  ): Promise<unknown | null> {
    const headers = new Headers({ Authorization: `Bearer ${this.options.apiKey}` });
    if (options.contentType !== undefined) {
      headers.set("Content-Type", options.contentType);
    }
    if (options.idempotencyKey !== undefined) {
      headers.set("Idempotency-Key", options.idempotencyKey);
    }

    let response: Response;
    try {
      response = await fetch(`${this.options.baseUrl}${path}`, {
        method: options.method,
        headers,
        ...(options.body === undefined ? {} : { body: options.body }),
        signal: AbortSignal.timeout(options.timeoutMs ?? this.options.timeoutMs),
      });
    } catch {
      throw new BlindPayProviderError(operation, true);
    }

    if (options.allowNotFound === true && response.status === 404) {
      return null;
    }

    const text = await response.text();
    if (!response.ok) {
      const payload = this.tryParseJson(text);
      const outOfRange = this.amountOutOfRange(response.status, payload);
      if (outOfRange !== undefined) {
        throw new BlindPayAmountOutOfRangeError(operation, outOfRange);
      }
      const sent = typeof options.body === "string" ? this.tryParseJson(options.body) : undefined;
      this.logger.warn(
        `BlindPay answered ${operation} with ${response.status}: ${describeRefusal(payload, sent)}`,
      );
      throw new BlindPayProviderError(
        operation,
        response.status === 429 || response.status >= 500,
        response.status,
        refusalCode(payload),
      );
    }

    if (text.length === 0) {
      return {};
    }
    const payload = this.tryParseJson(text);
    if (payload === undefined) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true, response.status);
    }
    return payload;
  }

  private tryParseJson(text: string): unknown {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return undefined;
    }
  }

  private unwrap(value: unknown, operation: string): Record<string, unknown> {
    const object = this.asObject(value, operation);
    if ("data" in object) {
      return this.asObject(object.data, operation);
    }
    return object;
  }

  private toRfi(value: unknown): BlindPayRfi {
    const object = this.asObject(value, "get_rfi");
    const request = object.request;
    if (!Array.isArray(request)) {
      throw new BlindPayProviderError("get_rfi_invalid_response", true);
    }

    const status = this.requiredString(object, "status", "get_rfi");
    if (!(["pending", "submitted", "expired", "cancelled"] as string[]).includes(status)) {
      throw new BlindPayProviderError("get_rfi_invalid_response", true);
    }

    return {
      id: this.requiredString(object, "id", "get_rfi"),
      status: status as BlindPayRfi["status"],
      request: request.map((section) => this.toRfiSection(section)),
      expiresAt: this.requiredString(object, "expires_at", "get_rfi"),
      createdAt: this.requiredString(object, "created_at", "get_rfi"),
    };
  }

  private toRfiSection(value: unknown): BlindPayRfi["request"][number] {
    const section = this.asObject(value, "get_rfi");
    if (!Array.isArray(section.fields)) {
      throw new BlindPayProviderError("get_rfi_invalid_response", true);
    }

    const supportingDocument = this.optionalString(section, "supporting_document");
    return {
      title: this.requiredString(section, "title", "get_rfi"),
      description: this.requiredString(section, "description", "get_rfi"),
      ...(supportingDocument === undefined ? {} : { supportingDocument }),
      fields: section.fields.map((field) => this.toRfiField(field)),
    };
  }

  private toRfiField(value: unknown): BlindPayRfi["request"][number]["fields"][number] {
    const field = this.asObject(value, "get_rfi");
    if (typeof field.required !== "boolean") {
      throw new BlindPayProviderError("get_rfi_invalid_response", true);
    }

    const regex = this.optionalString(field, "regex");
    const multiple = typeof field.multiple === "boolean" ? field.multiple : undefined;
    const items = Array.isArray(field.items)
      ? field.items.map((item) => {
          const option = this.asObject(item, "get_rfi");
          return {
            label: this.requiredString(option, "label", "get_rfi"),
            value: this.requiredString(option, "value", "get_rfi"),
          };
        })
      : undefined;

    return {
      key: this.requiredString(field, "key", "get_rfi"),
      label: this.requiredString(field, "label", "get_rfi"),
      required: field.required,
      ...(regex === undefined ? {} : { regex }),
      ...(multiple === undefined ? {} : { multiple }),
      ...(items === undefined ? {} : { items }),
    };
  }

  // Only `kyc_warnings` say what to correct. `fraud_warnings` are signals of the provider's risk
  // model, not reasons to show, so they are never read (SPEC-015 P3).
  private toKycWarnings(value: unknown): BlindPayKycWarning[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.flatMap((warning: unknown) => {
      const code = this.optionalString(warning, "code");
      const message = this.optionalString(warning, "message");
      const resolution = this.optionalString(warning, "resolution_status");
      if (code === undefined || message === undefined || resolution?.toUpperCase() === "RESOLVED") {
        return [];
      }
      return [{ code, message }];
    });
  }

  // Text fields only: document and selfie files are never copied into the next attempt.
  private toCustomerDraft(data: Record<string, unknown>): BlindPayCustomerDraft {
    const text = (key: string) => this.optionalString(data, key) ?? null;
    const dateOfBirth = text("date_of_birth");
    const idDocType = text("id_doc_type");
    return {
      firstName: text("first_name"),
      lastName: text("last_name"),
      dateOfBirth:
        dateOfBirth !== null && /^\d{4}-\d{2}-\d{2}/.test(dateOfBirth)
          ? dateOfBirth.slice(0, 10)
          : null,
      taxId: text("tax_id"),
      phoneNumber: text("phone_number"),
      addressLine1: text("address_line_1"),
      addressLine2: text("address_line_2"),
      city: text("city"),
      stateProvinceRegion: text("state_province_region"),
      postalCode: text("postal_code"),
      country: text("country"),
      idDocCountry: text("id_doc_country"),
      idDocType:
        idDocType === "PASSPORT" || idDocType === "ID_CARD" || idDocType === "DRIVERS"
          ? idDocType
          : null,
      idDocNumber: text("id_doc_number"),
      occupation: this.listed(data, "occupation", occupations),
      estimatedAnnualRevenue: this.listed(data, "estimated_annual_revenue", annualRevenues),
      expectedMonthlyVolume: this.listed(data, "expected_monthly_volume", monthlyVolumes),
      sourceOfFundsDocType: this.listed(data, "source_of_funds_doc_type", fundsSources),
      sourceOfWealth: this.listed(data, "source_of_wealth", wealthSources),
      proofOfAddressDocType: this.listed(data, "proof_of_address_doc_type", proofOfAddressTypes),
    };
  }

  /** A field whose value is one of the answers the form offers; anything else is asked again. */
  private listed<T extends string>(
    data: Record<string, unknown>,
    key: string,
    options: readonly T[],
  ): T | null {
    return options.find((option) => option === data[key]) ?? null;
  }

  private parseHttpsUrl(value: string, operation: string): URL {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:") {
        throw new Error("invalid protocol");
      }
      return url;
    } catch {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
  }

  private asObject(value: unknown, operation: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return value as Record<string, unknown>;
  }

  private requiredString(object: Record<string, unknown>, key: string, operation: string): string {
    const value = this.optionalString(object, key);
    if (value === undefined) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return value;
  }

  private requiredNumber(object: Record<string, unknown>, key: string, operation: string): number {
    const value = this.optionalNumber(object, key);
    if (value === undefined) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return value;
  }

  private optionalNumber(object: Record<string, unknown>, key: string): number | undefined {
    const value = object[key];
    return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
  }

  private optionalString(object: unknown, key: string): string | undefined {
    if (typeof object !== "object" || object === null || Array.isArray(object)) {
      return undefined;
    }
    const value = (object as Record<string, unknown>)[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }
}
