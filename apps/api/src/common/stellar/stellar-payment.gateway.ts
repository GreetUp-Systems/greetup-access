import { STELLAR_MAX_FEE_PER_OPERATION } from "@access/config";
import {
  Asset,
  Horizon,
  Keypair,
  Networks,
  NotFoundError,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import { isStellarHashSignature } from "./stellar-signature";
import {
  type PreparedPayment,
  type StellarPaymentGateway,
  UnexpectedPaymentError,
} from "./stellar-payment.types";
import { StellarProviderError } from "./stellar.types";

// BlindPay's transaction is valid for 30 seconds, already running when it gets here (SPEC-011 §3).
// With less than this left, the signature may not reach the network in time.
const minimumValidityMs = 10 * 1_000;
const stroopsPerCent = 100_000n;

export interface StellarPaymentGatewayOptions {
  horizonUrl: string;
  asset: { code: string; issuer: string };
  /** Where BlindPay receives a payout on this network. */
  payoutAddress: string;
  sponsorSecretKey: string;
}

export class StellarHorizonPaymentGateway implements StellarPaymentGateway {
  private readonly server: Horizon.Server;
  private readonly sponsor: Keypair;
  private readonly asset: Asset;

  constructor(private readonly options: StellarPaymentGatewayOptions) {
    this.server = new Horizon.Server(options.horizonUrl);
    this.sponsor = Keypair.fromSecret(options.sponsorSecretKey);
    this.asset = new Asset(options.asset.code, options.asset.issuer);
  }

  async getBalanceCents(address: string): Promise<bigint> {
    try {
      const account = await this.server.loadAccount(address);
      const line = account.balances.find(
        (balance) =>
          "asset_code" in balance &&
          balance.asset_code === this.asset.getCode() &&
          balance.asset_issuer === this.asset.getIssuer(),
      );
      return line === undefined ? 0n : toStroops(line.balance) / stroopsPerCent;
    } catch (error) {
      if (error instanceof NotFoundError) {
        return 0n;
      }
      throw new StellarProviderError("get_balance", true);
    }
  }

  checkPayment(input: {
    transactionXdr: string;
    address: string;
    amountCents: bigint;
  }): PreparedPayment {
    const transaction = this.parse(input.transactionXdr);
    const refuse = (reason: string): never => {
      throw new UnexpectedPaymentError(reason);
    };

    if (transaction.source !== input.address) {
      refuse("source");
    }
    if (transaction.signatures.length > 0) {
      refuse("signatures");
    }
    const [payment, ...others] = transaction.operations;
    if (payment === undefined || others.length > 0 || payment.type !== "payment") {
      return refuse("operations");
    }
    if (payment.source !== undefined && payment.source !== input.address) {
      refuse("operation_source");
    }
    if (payment.destination !== this.options.payoutAddress) {
      refuse("destination");
    }
    if (!payment.asset.equals(this.asset)) {
      refuse("asset");
    }
    if (toStroops(payment.amount) !== input.amountCents * stroopsPerCent) {
      refuse("amount");
    }
    // Without an end, a transaction refused today could still be sent another day.
    const end = Number(transaction.timeBounds?.maxTime ?? 0) * 1_000;
    if (end < Date.now() + minimumValidityMs) {
      refuse("validity");
    }

    return {
      transactionXdr: transaction.toXDR(),
      transactionHash: transaction.hash().toString("hex"),
    };
  }

  sealPayment(prepared: PreparedPayment, address: string, signature: string): string {
    const transaction = this.parse(prepared.transactionXdr);
    const hash = transaction.hash().toString("hex");
    if (
      hash !== prepared.transactionHash ||
      !isStellarHashSignature(hash, address, signature) ||
      transaction.source !== address
    ) {
      throw new UnexpectedPaymentError("signature");
    }
    transaction.addSignature(address, Buffer.from(signature.slice(2), "hex").toString("base64"));

    const envelope = TransactionBuilder.buildFeeBumpTransaction(
      this.sponsor,
      STELLAR_MAX_FEE_PER_OPERATION,
      transaction,
      Networks.TESTNET,
    );
    envelope.sign(this.sponsor);
    return envelope.toXDR();
  }

  private parse(xdr: string): Transaction {
    let parsed: unknown;
    try {
      parsed = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
    } catch {
      throw new UnexpectedPaymentError("envelope");
    }
    if (!(parsed instanceof Transaction)) {
      throw new UnexpectedPaymentError("envelope");
    }
    return parsed;
  }
}

/** Horizon and the SDK write amounts with seven decimals: "163.2400000". */
function toStroops(amount: string): bigint {
  const [whole = "0", fraction = ""] = amount.split(".");
  return BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, "0").slice(0, 7));
}
