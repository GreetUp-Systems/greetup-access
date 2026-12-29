import { BlindPayProviderError } from "../common/blindpay/blindpay.types";
import { SellingTermsService } from "./selling-terms.service";

const hour = 60 * 60 * 1_000;

function setup() {
  const getPayoutRate = jest.fn().mockResolvedValue({ commercialQuotation: 568, resultAmount: 0 });
  const service = new SellingTermsService(
    { ticketMinPriceCents: 6_000, token: "USDB" },
    { getPayoutRate },
  );
  return { getPayoutRate, service };
}

describe("SellingTermsService (SPEC-016 S40)", () => {
  it("tells the minimums and the month's limit in reais", async () => {
    const { service } = setup();
    await expect(service.terms()).resolves.toEqual({
      ticketMinPriceCents: 6_000,
      withdrawalMinDollarCents: 1_000,
      monthlyLimitCents: 5_680_000,
    });
  });

  it("asks for the quotation once an hour, however many people open the page", async () => {
    const { getPayoutRate, service } = setup();
    await Promise.all([service.terms(0), service.terms(0), service.terms(hour - 1)]);
    expect(getPayoutRate).toHaveBeenCalledTimes(1);
    getPayoutRate.mockResolvedValue({ commercialQuotation: 600, resultAmount: 0 });
    expect((await service.terms(hour)).monthlyLimitCents).toBe(6_000_000);
    expect(getPayoutRate).toHaveBeenCalledTimes(2);
  });

  it("answers without the limit when BlindPay fails, and asks again a minute later", async () => {
    const { getPayoutRate, service } = setup();
    getPayoutRate.mockRejectedValueOnce(new BlindPayProviderError("get_payout_rate", true));
    await expect(service.terms(0)).resolves.toMatchObject({
      ticketMinPriceCents: 6_000,
      monthlyLimitCents: null,
    });
    expect((await service.terms(30_000)).monthlyLimitCents).toBeNull();
    expect(getPayoutRate).toHaveBeenCalledTimes(1);
    expect((await service.terms(60_000)).monthlyLimitCents).toBe(5_680_000);
  });
});
