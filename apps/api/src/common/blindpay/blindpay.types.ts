export type BlindPayCustomerTypeValue = "individual" | "business";
export type BlindPayKycStatusValue =
  "verifying" | "approved" | "rejected" | "compliance_request" | "approved_rfi";

/** Every `kyc_status` the customer read can carry, including the ones the Access never sets. */
export const blindPayCustomerStatuses = [
  "verifying",
  "approved",
  "rejected",
  "deprecated",
  "pending_review",
  "awaiting_contract",
  "compliance_request",
  "approved_rfi",
] as const;
export type BlindPayCustomerStatus = (typeof blindPayCustomerStatuses)[number];

/**
 * What BlindPay asks of a Brazilian since 18/12/2026 (SPEC-015 15E): the answers the Access takes, a
 * part of BlindPay's lists. Someone else's money and gambling are left out of the origins.
 */
export const occupations = [
  "Employee",
  "Public servant",
  "Business owner or self-employed",
  "Student",
  "Retired",
  "Unemployed",
] as const;
export const annualRevenues = [
  "0_99999",
  "100000_999999",
  "1000000_9999999",
  "10000000_49999999",
  "50000000_249999999",
  "250000000_plus",
] as const;
/** Up to US$ 10,000 a month, BlindPay's limit for a Brazilian on KYC Standard (R15). */
export const monthlyVolumes = ["under_1k", "1k_5k", "5k_10k"] as const;
export const fundsSources = [
  "business_income",
  "salary",
  "investment_proceeds",
  "esops",
  "sale_of_assets_real_estate",
  "savings",
  "pension_retirement",
  "government_benefits",
  "inheritance",
  "gifts",
  "investment_loans",
] as const;
export const wealthSources = [
  "salary_or_wages",
  "business_dividends_or_profits",
  "pro_labore",
  "investments",
  "asset_sales",
  "savings",
  "inheritance",
  "affiliate_or_royalty_income",
] as const;
export const proofOfAddressTypes = [
  "UTILITY_BILL",
  "BANK_STATEMENT",
  "RENTAL_AGREEMENT",
  "TAX_DOCUMENT",
  "GOVERNMENT_CORRESPONDENCE",
] as const;

/** An AiPrise warning code with the provider's English message (SPEC-015 P3). */
export interface BlindPayKycWarning {
  code: string;
  message: string;
}

/** The data of an attempt, without any file, to fill the next one (SPEC-015 P4). */
export interface BlindPayCustomerDraft {
  firstName: string | null;
  lastName: string | null;
  /** YYYY-MM-DD. */
  dateOfBirth: string | null;
  taxId: string | null;
  phoneNumber: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  stateProvinceRegion: string | null;
  postalCode: string | null;
  country: string | null;
  idDocCountry: string | null;
  idDocType: "PASSPORT" | "ID_CARD" | "DRIVERS" | null;
  idDocNumber: string | null;
  occupation: (typeof occupations)[number] | null;
  estimatedAnnualRevenue: (typeof annualRevenues)[number] | null;
  expectedMonthlyVolume: (typeof monthlyVolumes)[number] | null;
  sourceOfFundsDocType: (typeof fundsSources)[number] | null;
  sourceOfWealth: (typeof wealthSources)[number] | null;
  proofOfAddressDocType: (typeof proofOfAddressTypes)[number] | null;
}

export interface BlindPayCustomerAttempt {
  status: BlindPayCustomerStatus;
  warnings: BlindPayKycWarning[];
  draft: BlindPayCustomerDraft;
}

export interface BlindPayTermsSession {
  url: string;
}

export interface BlindPayUploadedDocument {
  fileUrl: string;
}

export interface BlindPayCreatedCustomer {
  id: string;
}

/** The customer's KYC status and the version it belongs to: BlindPay's `updated_at`, when sent. */
export interface BlindPayCustomerKyc {
  kycStatus: BlindPayKycStatusValue;
  updatedAt: Date | null;
}

export interface BlindPayBlockchainWallet {
  id: string;
  address: string;
  network: "stellar_testnet";
}

export interface BlindPayRfiField {
  key: string;
  label: string;
  required: boolean;
  regex?: string;
  items?: Array<{ label: string; value: string }>;
  multiple?: boolean;
}

export interface BlindPayRfiSection {
  title: string;
  description: string;
  supportingDocument?: string;
  fields: BlindPayRfiField[];
}

export interface BlindPayRfi {
  id: string;
  status: "pending" | "submitted" | "expired" | "cancelled";
  request: BlindPayRfiSection[];
  expiresAt: string;
  createdAt: string;
}

export type BlindPayRfiAnswers = Record<string, string | string[]>;

export interface BlindPayPayinQuoteInput {
  blockchainWalletId: string;
  requestAmountCents: number;
  token: string;
  partnerFeeId: string | undefined;
}

/** Amounts in minor units: BRL cents on the sender side, stablecoin units on the receiver side. */
export interface BlindPayPayinQuote {
  id: string;
  expiresAt: Date;
  senderAmount: number;
  receiverAmount: number;
  commercialQuotation: number;
  blindpayQuotation: number;
  flatFee: number;
  partnerFeeAmount: number;
}

export interface BlindPayPayin {
  id: string;
  status: string;
  pixCode: string;
}

export interface BlindPayGateway {
  createTermsOfServiceUrl(input: {
    idempotencyKey: string;
    redirectUrl: string;
  }): Promise<BlindPayTermsSession>;
  uploadDocument(
    input: { filename: string; mimeType: string; content: Buffer },
    idempotencyKey: string,
  ): Promise<BlindPayUploadedDocument>;
  createCustomer(
    input: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<BlindPayCreatedCustomer>;
  getCustomerKyc(customerId: string): Promise<BlindPayCustomerKyc>;
  getCustomerAttempt(customerId: string): Promise<BlindPayCustomerAttempt>;
  getOpenRfi(customerId: string): Promise<BlindPayRfi | null>;
  submitRfi(customerId: string, answers: BlindPayRfiAnswers, idempotencyKey: string): Promise<void>;
  registerExternalStellarWallet(
    input: { customerId: string; address: string; name: string },
    idempotencyKey: string,
  ): Promise<BlindPayBlockchainWallet>;
  /**
   * Development only: a small issue of USDB, BlindPay's test currency, whose issuer releases the
   * wallet with it. Until then the network refuses every USDB payment to that wallet.
   */
  releaseTestWallet(address: string): Promise<void>;
  createPayinQuote(
    input: BlindPayPayinQuoteInput,
    idempotencyKey: string,
  ): Promise<BlindPayPayinQuote>;
  createPayin(quoteId: string, idempotencyKey: string): Promise<BlindPayPayin>;
}

export class BlindPayProviderError extends Error {
  constructor(
    readonly operation: string,
    readonly retryable: boolean,
    readonly statusCode?: number,
    readonly providerCode?: string,
  ) {
    super(`BlindPay operation failed: ${operation}`);
    this.name = "BlindPayProviderError";
  }
}

/**
 * A quote whose amount is outside the payment method's range, in dollars at the current rate (Pix:
 * US$ 10 to US$ 10,000). BlindPay sends no code for it, only the message, so the gateway reads it.
 */
export class BlindPayAmountOutOfRangeError extends BlindPayProviderError {
  constructor(
    operation: string,
    readonly direction: "below_minimum" | "above_maximum",
  ) {
    super(operation, false, 400, `amount_${direction}`);
    this.name = "BlindPayAmountOutOfRangeError";
  }
}

export const BLINDPAY_GATEWAY = Symbol("BLINDPAY_GATEWAY");
export const BLINDPAY_WEBHOOK_SECRET = Symbol("BLINDPAY_WEBHOOK_SECRET");
export const BLINDPAY_ALLOWED_REDIRECT_ORIGINS = Symbol("BLINDPAY_ALLOWED_REDIRECT_ORIGINS");
