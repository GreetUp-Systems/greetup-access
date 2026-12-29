import { Injectable } from "@nestjs/common";

import type { BlindPayPayoutGateway } from "../common/blindpay/blindpay-payout.types";
import { BlindPayProviderError } from "../common/blindpay/blindpay.types";
import { minimumWithdrawalCents } from "../withdrawals/withdrawal-limits";
import type { SellingTermsView } from "./event-listing.types";

/** US$ 10 mil a month: BlindPay's limit for a person (SPEC-016 S37). */
const monthlyLimitDollarCents = 1_000_000;
/** The quotation does not depend on the amount: US$ 100 only to ask for it. */
const rateSampleCents = 10_000;
const hourMs = 60 * 60 * 1_000;
/** After a failure, how long the visits go without asking again. */
const retryMs = 60 * 1_000;

/**
 * The numbers the producers' page tells before anyone signs up (SPEC-016 S40). Anyone can open the page,
 * so the quotation is asked for at most once an hour, and visits at the same time share the answer.
 */
@Injectable()
export class SellingTermsService {
  private limit: Promise<number | null> | null = null;
  private limitUntil = 0;

  constructor(
    private readonly options: { ticketMinPriceCents: number; token: string },
    private readonly blindPay: Pick<BlindPayPayoutGateway, "getPayoutRate">,
  ) {}

  async terms(now = Date.now()): Promise<SellingTermsView> {
    return {
      ticketMinPriceCents: this.options.ticketMinPriceCents,
      withdrawalMinDollarCents: minimumWithdrawalCents,
      monthlyLimitCents: await this.monthlyLimit(now),
    };
  }

  private monthlyLimit(now: number): Promise<number | null> {
    if (this.limit === null || now >= this.limitUntil) {
      this.limitUntil = now + hourMs;
      this.limit = this.readMonthlyLimit(now);
    }
    return this.limit;
  }

  private async readMonthlyLimit(now: number): Promise<number | null> {
    try {
      const { commercialQuotation } = await this.blindPay.getPayoutRate({
        token: this.options.token,
        amountCents: rateSampleCents,
      });
      return Math.floor((monthlyLimitDollarCents * commercialQuotation) / 100);
    } catch (error) {
      if (!(error instanceof BlindPayProviderError)) {
        throw error;
      }
      this.limitUntil = now + retryMs;
      return null;
    }
  }
}
