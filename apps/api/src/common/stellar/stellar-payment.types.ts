export interface PreparedPayment {
  transactionXdr: string;
  transactionHash: string;
}

/**
 * The transaction the provider prepared is not the payment the producer was shown (SPEC-011 §6):
 * nobody signs it.
 */
export class UnexpectedPaymentError extends Error {
  constructor(readonly reason: string) {
    super(`The prepared Stellar payment is not the quoted one: ${reason}`);
    this.name = "UnexpectedPaymentError";
  }
}

/** The producer's money on the network and the payment that takes it out (SPEC-011). */
export interface StellarPaymentGateway {
  /** What the account has of the payment currency, in cents, rounded down; zero without the account. */
  getBalanceCents(address: string): Promise<bigint>;
  /** Accepts BlindPay's transaction only as one payment of `amountCents` from `address` to BlindPay. */
  checkPayment(input: {
    transactionXdr: string;
    address: string;
    amountCents: bigint;
  }): PreparedPayment;
  /**
   * The transaction with the producer's signature, inside an envelope whose network fee Access pays:
   * the producer's account holds no XLM. It is handed to BlindPay, never sent to the network here.
   */
  sealPayment(prepared: PreparedPayment, address: string, signature: string): string;
}

export const STELLAR_PAYMENT_GATEWAY = Symbol("STELLAR_PAYMENT_GATEWAY");
