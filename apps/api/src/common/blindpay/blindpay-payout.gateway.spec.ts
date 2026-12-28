import { Logger } from "@nestjs/common";

import { BlindPayPayoutHttpGateway } from "./blindpay-payout.gateway";
import { BlindPayAmountOutOfRangeError } from "./blindpay.types";

const gateway = new BlindPayPayoutHttpGateway({
  apiKey: "blindpay-test-key",
  instanceId: "in_test",
  baseUrl: "https://api.blindpay.com/v1",
  timeoutMs: 500,
});
const base = "https://api.blindpay.com/v1/instances/in_test";

describe("BlindPayPayoutHttpGateway", () => {
  let fetchMock: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
    fetchMock = jest.spyOn(global, "fetch");
  });
  afterEach(() => jest.restoreAllMocks());

  const answer = (body: unknown, status = 200) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  const sent = () => {
    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    return {
      url,
      key: (init.headers as Headers).get("Idempotency-Key"),
      body: typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
    };
  };

  // The answers below are the ones the test instance gave on 28/12/2026.
  const quote = {
    id: "qu_8X5pmclJMA57",
    expires_at: 1798487558658,
    commercial_quotation: 568,
    blindpay_quotation: 567.43,
    sender_amount: 892,
    receiver_amount: 5000,
    flat_fee: 10,
  };

  it("quotes exact reais with the fees on top, and exact dollars with the fees inside", async () => {
    answer(quote);
    await expect(
      gateway.createPayoutQuote(
        { bankAccountId: "ba_1", side: "receiver", requestAmountCents: 5_000, token: "USDB" },
        "key-1",
      ),
    ).resolves.toEqual({
      id: "qu_8X5pmclJMA57",
      expiresAt: new Date(1798487558658),
      senderAmount: 892,
      receiverAmount: 5_000,
      commercialQuotation: 568,
      blindpayQuotation: 567.43,
    });
    const request = {
      bank_account_id: "ba_1",
      network: "stellar_testnet",
      token: "USDB",
    };
    expect(sent()).toEqual({
      url: `${base}/quotes`,
      key: "key-1",
      body: { ...request, currency_type: "receiver", cover_fees: true, request_amount: 5_000 },
    });

    answer(quote);
    await gateway.createPayoutQuote(
      { bankAccountId: "ba_1", side: "sender", requestAmountCents: 892, token: "USDB" },
      "key-2",
    );
    expect(sent().body).toEqual({
      ...request,
      currency_type: "sender",
      cover_fees: false,
      request_amount: 892,
    });
  });

  it.each([
    ["$10000.01", "above_maximum"],
    ["$0.05", "below_minimum"],
  ])("reads that %s is out of the payout's range", async (amount, direction) => {
    answer(
      {
        success: false,
        code: "LIMITS_AMOUNT_OUT_OF_RANGE",
        message: `The sender amount is ${amount}. It should be between $0.1 and $10000`,
      },
      400,
    );
    const error: unknown = await gateway
      .createPayoutQuote(
        { bankAccountId: "ba_1", side: "sender", requestAmountCents: 1, token: "USDB" },
        "key",
      )
      .catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(BlindPayAmountOutOfRangeError);
    expect(error).toMatchObject({ direction });
  });

  it("asks for the payout with the signed transaction and reads its state", async () => {
    answer({
      id: "po_slZaguF3b1it",
      status: "refunded",
      tracking_payment: { provider_error_reason: "invalid_key" },
    });
    await expect(
      gateway.createStellarPayout(
        { quoteId: "qu_1", address: "GABC", signedTransaction: "AAAA" },
        "payout-key",
      ),
    ).resolves.toEqual({
      id: "po_slZaguF3b1it",
      status: "refunded",
      updatedAt: null,
      failureReason: "invalid_key",
    });
    expect(sent()).toEqual({
      url: `${base}/payouts/stellar`,
      key: "payout-key",
      body: { quote_id: "qu_1", signed_transaction: "AAAA", sender_wallet_address: "GABC" },
    });
  });

  it.each([
    { retryable: true, status: 503 },
    { retryable: false, status: 400 },
  ])("tells a refusal from an answer that did not come: $status", async ({ retryable, status }) => {
    answer({ code: "QUOTES_ALREADY_USED", message: "quote_already_used" }, status);
    await expect(
      gateway.createStellarPayout(
        { quoteId: "qu_1", address: "GABC", signedTransaction: "AAAA" },
        "key",
      ),
    ).rejects.toMatchObject({
      retryable,
      statusCode: status,
      providerCode: "QUOTES_ALREADY_USED",
    });
  });

  it("finds the payout a quote became, in either shape of the list", async () => {
    const payout = {
      id: "po_1",
      quote_id: "qu_1",
      status: "completed",
      updated_at: "2026-12-28T19:48:03.913Z",
    };
    const others = [{ id: "po_0", quote_id: "qu_0", status: "failed" }];
    const found = {
      id: "po_1",
      status: "completed",
      updatedAt: new Date("2026-12-28T19:48:03.913Z"),
      failureReason: null,
    };
    answer({ data: [...others, payout], pagination: {} });
    await expect(gateway.findPayoutByQuote("re_1", "qu_1")).resolves.toEqual(found);
    answer([payout]);
    await expect(gateway.findPayoutByQuote("re_1", "qu_1")).resolves.toEqual(found);
    answer(others);
    await expect(gateway.findPayoutByQuote("re_1", "qu_1")).resolves.toBeNull();
  });

  it("never writes the CPF of a refused Pix key to the log", async () => {
    answer({ code: "VALIDATION_FAILED", message: "pix_key 52998224725 is not valid" }, 400);
    await expect(
      gateway.createPixAccount({ customerId: "re_1", pixKey: "52998224725" }, "key"),
    ).rejects.toMatchObject({ retryable: false });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("52998224725");
  });

  it("reads the rate with what would arrive", async () => {
    answer({ commercial_quotation: 567.92, blindpay_quotation: 567.35, result_amount: 5616 });
    await expect(gateway.getPayoutRate({ token: "USDB", amountCents: 1_000 })).resolves.toEqual({
      commercialQuotation: 567.92,
      resultAmount: 5616,
    });
    expect(sent().body).toEqual({
      from: "USDB",
      to: "BRL",
      request_amount: 1_000,
      currency_type: "sender",
    });
  });
});
