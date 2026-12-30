import "reflect-metadata";

import { createHmac, randomUUID } from "node:crypto";

import { type ApiConfig } from "@access/config";
import { type Prisma, PrismaClient } from "@access/database";
import { type INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  Account,
  Asset,
  FeeBumpTransaction,
  Horizon,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import request from "supertest";

import { AppModule } from "../src/app.module";
import { configureApplication } from "../src/app.setup";
import {
  BLINDPAY_PAYOUT_GATEWAY,
  type BlindPayPayout,
  type BlindPayPayoutGateway,
  type BlindPayPayoutQuoteInput,
  type BlindPayPayoutStatus,
} from "../src/common/blindpay/blindpay-payout.types";
import {
  BLINDPAY_GATEWAY,
  BlindPayAmountOutOfRangeError,
  BlindPayProviderError,
} from "../src/common/blindpay/blindpay.types";
import { PRIVY_GATEWAY, type PrivyGateway } from "../src/common/privy/privy.types";
import { StellarHorizonPaymentGateway } from "../src/common/stellar/stellar-payment.gateway";
import { STELLAR_PAYMENT_GATEWAY } from "../src/common/stellar/stellar-payment.types";
import {
  STELLAR_GATEWAY,
  StellarProviderError,
  type StellarTransactionStatus,
} from "../src/common/stellar/stellar.types";
import { stellarTestConfig } from "./test-stellar-config";
import { ticketsTestConfig } from "./test-tickets-config";

const ownerDatabaseUrl = "postgresql://test:test@localhost:5433/access_test";
const webhookDatabaseUrl =
  "postgresql://access_blindpay_webhook_login:test_webhook@localhost:5433/access_test";

const config: ApiConfig = {
  appEnv: "test",
  apiPort: 0,
  databaseUrl: "postgresql://access_runtime:test_runtime@localhost:5433/access_test",
  databaseDirectUrl: ownerDatabaseUrl,
  redisUrl: "redis://localhost:6380",
  healthCheckTimeoutMs: 250,
  privyAppId: "test-app-id",
  privyAppSecret: "test-app-secret",
  privyJwtVerificationKey: "test-verification-key",
  privyApiTimeoutMs: 500,
  databaseBlindPayWebhookUrl: webhookDatabaseUrl,
  blindPayApiKey: "blindpay-test-key",
  blindPayInstanceId: "in_test",
  blindPayBaseUrl: "https://api.blindpay.com/v1",
  // Built at runtime: the same test-only value the other suites use for the webhook secret.
  blindPayWebhookSecret: `whsec_${Buffer.from("test").toString("base64")}`,
  blindPayApiTimeoutMs: 500,
  blindPayAllowedRedirectOrigins: ["http://localhost:3000"],
  blindPayPartnerFeeId: undefined,
  ticketMinPriceCents: 6_000,
  purchaseMaxTotalCents: 4_000_000,
  corsOrigins: [],
  ...stellarTestConfig,
  ...ticketsTestConfig,
};

// Wallet keys generated at runtime: the test signs the prepared hash as the browser would (D-28).
const users = {
  host: { token: "withdrawals-host", key: Keypair.random() },
  rival: { token: "withdrawals-rival", key: Keypair.random() },
} as const;
type TestUser = (typeof users)[keyof typeof users];
const privyUserId = (user: TestUser) => `did:privy:${user.token}`;

const notUsed = (): never => {
  throw new Error("not used");
};
const privy: PrivyGateway = {
  async verifyAccessToken(token: string) {
    const user = Object.values(users).find((candidate) => candidate.token === token);
    if (user === undefined) {
      throw new Error("invalid token");
    }
    return { privyUserId: privyUserId(user), sessionId: `${token}-session` };
  },
  getIdentity: notUsed,
  findStellarWallet: notUsed,
  createStellarWallet: notUsed,
};

const usdb = new Asset(stellarTestConfig.stellarAssetCode, stellarTestConfig.stellarAssetIssuer);
const cpf = "529.982.247-25"; // passes the check digits and is used as an example; nobody's data
const failure = (status: number | undefined, code?: string) =>
  new BlindPayProviderError("create_stellar_payout", status === undefined, status, code);

/** BlindPay as it answered on 28/12/2026: 0.1% + US$ 0.10, R$ 5.68 for a dollar. */
class FakePayouts implements BlindPayPayoutGateway {
  document: string | null = "***.982.247-**";
  pixKeys: { customerId: string; pixKey: string }[] = [];
  requests: { quoteId: string; signedTransaction: string; key: string }[] = [];
  created = new Map<string, BlindPayPayout & { quoteId: string }>();
  status: BlindPayPayoutStatus = "processing";
  /** What happens to the next requests for a payout: before or after BlindPay creates it. */
  before: Error[] = [];
  after: Error[] = [];
  onCreated: ((payoutId: string, quoteId: string) => Promise<void>) | undefined;
  rateError: Error | undefined;
  quoteError: Error | undefined;
  tamper: ((builder: TransactionBuilder, address: string) => void) | undefined;
  quoteSeconds = 300;
  private quotes = new Map<string, number>();

  async getPayoutRate({ amountCents }: { amountCents: number }) {
    if (this.rateError !== undefined) {
      throw this.rateError;
    }
    return { commercialQuotation: 568, resultAmount: (amountCents - 10) * 5.6743 };
  }
  async getCustomerDocument() {
    return this.document;
  }
  async createPixAccount(input: { customerId: string; pixKey: string }) {
    this.pixKeys.push(input);
    return { id: `ba_${randomUUID()}` };
  }
  async createPayoutQuote(input: BlindPayPayoutQuoteInput) {
    if (this.quoteError !== undefined) {
      throw this.quoteError;
    }
    const id = `qu_${randomUUID()}`;
    const amounts =
      input.side === "receiver"
        ? {
            senderAmount: Math.ceil(input.requestAmountCents / 5.6743 + 10),
            receiverAmount: input.requestAmountCents,
          }
        : {
            senderAmount: input.requestAmountCents,
            receiverAmount: Math.floor((input.requestAmountCents - 10) * 5.6743),
          };
    this.quotes.set(id, amounts.senderAmount);
    return {
      id,
      expiresAt: new Date(Date.now() + this.quoteSeconds * 1_000),
      ...amounts,
      commercialQuotation: 568,
      blindpayQuotation: 567.43,
    };
  }
  async prepareStellarPayout({ quoteId, address }: { quoteId: string; address: string }) {
    const builder = new TransactionBuilder(new Account(address, "7"), {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    });
    if (this.tamper === undefined) {
      const amount = (this.quotes.get(quoteId)! / 100).toFixed(2);
      builder.addOperation(
        Operation.payment({
          destination: stellarTestConfig.stellarAssetIssuer,
          asset: usdb,
          amount,
        }),
      );
    } else {
      this.tamper(builder, address);
    }
    // As BlindPay does (SPEC-011 §3).
    return builder.setTimeout(30).build().toXDR();
  }
  async createStellarPayout(
    input: { quoteId: string; address: string; signedTransaction: string },
    key: string,
  ): Promise<BlindPayPayout> {
    this.requests.push({ ...input, key });
    const before = this.before.shift();
    if (before !== undefined) {
      throw before;
    }
    const replayed = this.created.get(key);
    if (replayed === undefined) {
      const id = `po_${randomUUID()}`;
      this.created.set(key, {
        id,
        status: this.status,
        updatedAt: null,
        failureReason: null,
        quoteId: input.quoteId,
      });
      await this.onCreated?.(id, input.quoteId);
    }
    const after = this.after.shift();
    if (after !== undefined) {
      throw after;
    }
    return this.created.get(key)!;
  }
  async getPayout(id: string): Promise<BlindPayPayout> {
    return [...this.created.values()].find((payout) => payout.id === id)!;
  }
  async findPayoutByQuote(_customer: string, quoteId: string): Promise<BlindPayPayout | null> {
    return [...this.created.values()].find((payout) => payout.quoteId === quoteId) ?? null;
  }
}

describe("withdrawals integration (SPEC-011)", () => {
  let app: INestApplication;
  let ownerPrisma: PrismaClient;
  let runtimePrisma: PrismaClient;
  let webhookPrisma: PrismaClient;
  let payouts: FakePayouts;
  let balance: bigint | Error;
  let onNetwork: StellarTransactionStatus | Error;
  let submitToNetwork: jest.SpyInstance;
  let errors: jest.SpyInstance;
  let logs: jest.SpyInstance[];
  let messages = 0;

  // The checks and the seal are the real ones; only the balance does not come from the network.
  class Payments extends StellarHorizonPaymentGateway {
    override async getBalanceCents(): Promise<bigint> {
      if (balance instanceof Error) {
        throw balance;
      }
      return balance;
    }
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
      .overrideProvider(PRIVY_GATEWAY)
      .useValue(privy)
      .overrideProvider(BLINDPAY_GATEWAY)
      .useValue({})
      .overrideProvider(BLINDPAY_PAYOUT_GATEWAY)
      .useValue(
        new Proxy({} as BlindPayPayoutGateway, {
          get: (_target, name) => {
            const value: unknown = Reflect.get(payouts ?? {}, name);
            return typeof value === "function" ? value.bind(payouts) : value;
          },
        }),
      )
      .overrideProvider(STELLAR_PAYMENT_GATEWAY)
      .useValue(
        new Payments({
          horizonUrl: config.stellarHorizonUrl,
          asset: { code: config.stellarAssetCode, issuer: config.stellarAssetIssuer },
          payoutAddress: config.stellarAssetIssuer,
          sponsorSecretKey: stellarTestConfig.stellarSponsorSecretKey,
        }),
      )
      .overrideProvider(STELLAR_GATEWAY)
      .useValue({
        getTransactionStatus: async () => {
          if (onNetwork instanceof Error) {
            throw onNetwork;
          }
          return onNetwork;
        },
      })
      .compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
    ownerPrisma = new PrismaClient({ datasources: { db: { url: ownerDatabaseUrl } } });
    runtimePrisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
    webhookPrisma = new PrismaClient({ datasources: { db: { url: webhookDatabaseUrl } } });
  });

  async function cleanDatabase(): Promise<void> {
    await ownerPrisma.blindPayWebhookDelivery.deleteMany();
    await ownerPrisma.withdrawal.deleteMany();
    await ownerPrisma.blindPayCustomer.deleteMany();
    await ownerPrisma.producerProfile.deleteMany();
    await ownerPrisma.walletAccount.deleteMany();
    await ownerPrisma.user.deleteMany();
  }

  async function createProducer(user: TestUser) {
    const { id } = await ownerPrisma.user.create({
      data: {
        privyUserId: privyUserId(user),
        email: `${user.token}@example.com`,
        wallet: {
          create: { privyWalletId: user.token, stellarAddress: user.key.publicKey() },
        },
      },
    });
    return ownerPrisma.producerProfile.create({
      data: {
        userId: id,
        displayName: user.token,
        blindPayCustomers: {
          create: {
            externalCustomerId: `re_${user.token}`,
            providerIdempotencyKey: user.token,
            customerType: "INDIVIDUAL",
            creationStatus: "CREATED",
            kycStatus: "APPROVED",
            externalBlockchainWalletId: `bw_${user.token}`,
          },
        },
      },
    });
  }

  beforeEach(async () => {
    await cleanDatabase();
    payouts = new FakePayouts();
    balance = 16_324n;
    onNetwork = "not_found";
    await createProducer(users.host);
    await createProducer(users.rival);
    submitToNetwork = jest.spyOn(Horizon.Server.prototype, "submitTransaction");
    errors = jest.spyOn(Logger.prototype, "error").mockImplementation();
    logs = [errors, jest.spyOn(Logger.prototype, "warn").mockImplementation()];
  });

  afterEach(() => {
    // W7: whatever happens, the API never sends the producer's money to the network by itself.
    expect(submitToNetwork).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await cleanDatabase();
    await Promise.all(
      [runtimePrisma, webhookPrisma, ownerPrisma].map((prisma) => prisma.$disconnect()),
    );
    await app.close();
  });

  function api(user: TestUser) {
    const auth = `Bearer ${user.token}`;
    const call = (method: "get" | "post" | "put", path: string, body?: object) => {
      const server = request(app.getHttpServer());
      return server[method](`/api/producers/me/${path}`).set("Authorization", auth).send(body);
    };
    return {
      balance: () => call("get", "balance"),
      pix: (document: unknown) => call("put", "pix-account", { document }),
      quote: (body: object) => call("post", "withdrawals", body),
      authorize: (id: string) => call("post", `withdrawals/${id}/authorize`),
      sign: (id: string, hash: string, key: Keypair = user.key) =>
        call("post", `withdrawals/${id}/signature`, {
          hash,
          signature: `0x${key.sign(Buffer.from(hash, "hex")).toString("hex")}`,
        }),
      list: () => call("get", "withdrawals"),
      read: (id: string) => call("get", `withdrawals/${id}`),
    };
  }

  /** A withdrawal ready to be signed. */
  async function authorized(user: TestUser = users.host, body: object = { receiveCents: 50_000 }) {
    await api(user).pix(cpf).expect(200);
    const quoted = await api(user).quote(body).expect(201);
    const response = await api(user).authorize(quoted.body.id).expect(200);
    return { id: quoted.body.id as string, hash: response.body.hashToSign as string };
  }

  const row = (id: string) => ownerPrisma.withdrawal.findUniqueOrThrow({ where: { id } });

  /** As if the request had been made a while ago. */
  const backdate = (id: string, data: Prisma.WithdrawalUpdateInput) =>
    ownerPrisma.withdrawal.update({ where: { id }, data });
  const longAgo = () => new Date(Date.now() - 60_000);

  function webhook(payload: Record<string, unknown>, event = "payout.update") {
    const body = JSON.stringify({ webhook_event: event, ...payload });
    const messageId = `msg_payout_${(messages += 1)}`;
    const timestamp = Math.floor(Date.now() / 1_000);
    const signature = createHmac("sha256", Buffer.from("test", "utf8"))
      .update(Buffer.from(`${messageId}.${timestamp}.${body}`, "utf8"))
      .digest("base64");
    return () =>
      request(app.getHttpServer())
        .post("/api/webhooks/blindpay")
        .set("Content-Type", "application/json")
        .set("svix-id", messageId)
        .set("svix-timestamp", String(timestamp))
        .set("svix-signature", `v1,${signature}`)
        .send(body);
  }

  describe("the balance", () => {
    it("comes from the network, with reais estimated at the rate of the moment", async () => {
      const { body } = await api(users.host).balance().expect(200);
      expect(body).toEqual({
        dollarCents: 16_324,
        estimatedCents: 92_720,
        receivableCents: 92_570,
        rate: 5.68,
        minimumDollarCents: 1_000,
        pixDocument: null,
        withdrawals: "available",
      });
    });

    it("keeps the dollars when BlindPay does not answer the rate", async () => {
      payouts.rateError = failure(undefined);
      const { body } = await api(users.host).balance().expect(200);
      expect(body).toMatchObject({
        dollarCents: 16_324,
        estimatedCents: null,
        receivableCents: null,
        rate: null,
      });
    });

    it("is never shown as zero because the network did not answer", async () => {
      balance = new StellarProviderError("get_balance", true);
      const { body } = await api(users.host).balance().expect(503);
      expect(body.code).toBe("balance_unavailable");
    });

    it("below the minimum has a value and nothing to receive", async () => {
      balance = 550n;
      const { body } = await api(users.host).balance().expect(200);
      expect(body).toMatchObject({
        dollarCents: 550,
        estimatedCents: 3_124,
        receivableCents: null,
      });
    });

    it.each(["COMPLIANCE_REQUEST", "VERIFYING"] as const)(
      "is shown with the withdrawals paused while the account is %s",
      async (kycStatus) => {
        await ownerPrisma.blindPayCustomer.updateMany({ data: { kycStatus } });
        const { body } = await api(users.host).balance().expect(200);
        expect(body).toMatchObject({ dollarCents: 16_324, withdrawals: "paused" });
        const refused = await api(users.host).quote({ all: true }).expect(409);
        expect(refused.body.code).toBe("withdrawals_paused");
      },
    );
  });

  describe("the CPF that receives", () => {
    it("is registered once, and only its middle is kept", async () => {
      const saved = await api(users.host).pix(cpf).expect(200);
      expect(saved.body).toEqual({ pixDocument: "•••.982.247-••" });
      await api(users.host).pix("52998224725").expect(200);
      expect(payouts.pixKeys).toEqual([
        { customerId: `re_${users.host.token}`, pixKey: "52998224725" },
      ]);
      const { body } = await api(users.host).balance().expect(200);
      expect(body.pixDocument).toBe("•••.982.247-••");
      const stored = JSON.stringify(await ownerPrisma.blindPayCustomer.findMany());
      expect(stored).not.toContain("52998224725");
      expect(stored).not.toContain(cpf);
    });

    it.each([
      ["111.444.777-35", 409, "document_mismatch"],
      ["529.982.247-26", 400, "invalid_document"],
      ["", 400, "invalid_document"],
    ])("refuses %s", async (document, status, code) => {
      const { body } = await api(users.host).pix(document).expect(status);
      expect(body.code).toBe(code);
      expect(payouts.pixKeys).toEqual([]);
    });

    it("is not registered when BlindPay shows nothing to compare with", async () => {
      payouts.document = "•••• 4725";
      const { body } = await api(users.host).pix(cpf).expect(503);
      expect(body.code).toBe("document_check_unavailable");
      expect(payouts.pixKeys).toEqual([]);
    });

    it("never goes to a log", async () => {
      payouts.document = null;
      await api(users.host).pix(cpf).expect(503);
      const written = JSON.stringify(logs.flatMap((log) => log.mock.calls));
      expect(written).not.toContain("529");
    });

    it("is needed before the first quote", async () => {
      const { body } = await api(users.host).quote({ all: true }).expect(409);
      expect(body.code).toBe("pix_account_missing");
    });
  });

  describe("the quote", () => {
    beforeEach(() => api(users.host).pix(cpf).expect(200));

    it("delivers exactly the reais asked for", async () => {
      const { body } = await api(users.host).quote({ receiveCents: 50_000 }).expect(201);
      expect(body).toMatchObject({
        status: "quoted",
        receiveCents: 50_000,
        dollarCents: 8_822,
        feeCents: 109,
        rate: 5.68,
        payoutCode: null,
      });
      await expect(api(users.host).list().expect(200)).resolves.toMatchObject({ body: [] });
    });

    it("of everything empties the balance", async () => {
      const { body } = await api(users.host).quote({ all: true }).expect(201);
      expect(body).toMatchObject({ dollarCents: 16_324, receiveCents: 92_570 });
    });

    it.each([
      [{ receiveCents: 5_000 }, 422, "below_minimum"],
      [{ receiveCents: 95_000 }, 422, "insufficient_balance"],
      [{ receiveCents: 0 }, 400, "invalid_withdrawal"],
      [{ receiveCents: 10.5 }, 400, "invalid_withdrawal"],
      [{ all: true, receiveCents: 50_000 }, 400, "invalid_withdrawal"],
      [{}, 400, "invalid_withdrawal"],
    ])("of %j is refused", async (input, status, code) => {
      const { body } = await api(users.host).quote(input).expect(status);
      expect(body.code).toBe(code);
      await expect(ownerPrisma.withdrawal.count()).resolves.toBe(0);
    });

    it("tells BlindPay's limits", async () => {
      payouts.quoteError = new BlindPayAmountOutOfRangeError("quote", "above_maximum");
      expect((await api(users.host).quote({ all: true }).expect(422)).body.code).toBe(
        "above_maximum",
      );
      payouts.quoteError = failure(400, "LIMITS_VOLUME_EXCEEDED");
      expect((await api(users.host).quote({ all: true }).expect(422)).body.code).toBe(
        "above_maximum",
      );
    });

    it("with a balance below the minimum is refused", async () => {
      balance = 999n;
      const { body } = await api(users.host).quote({ all: true }).expect(422);
      expect(body).toMatchObject({ code: "below_minimum", minimumDollarCents: 1_000 });
    });

    it("takes the place of the one before, whose id no longer works", async () => {
      const first = await api(users.host).quote({ receiveCents: 50_000 }).expect(201);
      const second = await api(users.host).quote({ receiveCents: 60_000 }).expect(201);
      expect(second.body.id).not.toBe(first.body.id);
      await api(users.host).authorize(first.body.id).expect(404);
      await api(users.host).authorize(second.body.id).expect(200);
      await expect(ownerPrisma.withdrawal.count()).resolves.toBe(1);
    });

    it("asked for several times at once leaves one open", async () => {
      const answers = await Promise.all(
        [50_000, 60_000, 70_000].map((receiveCents) => api(users.host).quote({ receiveCents })),
      );
      expect(answers.filter(({ status }) => status === 201).length).toBeGreaterThan(0);
      expect(answers.every(({ status }) => status === 201 || status === 409)).toBe(true);
      await expect(ownerPrisma.withdrawal.count()).resolves.toBe(1);
    });

    it("that is about to expire is not signed", async () => {
      payouts.quoteSeconds = 20;
      const { body } = await api(users.host).quote({ all: true }).expect(201);
      expect((await api(users.host).authorize(body.id).expect(409)).body.code).toBe(
        "quote_expired",
      );
    });
  });

  describe("the payment to sign", () => {
    const issuer = stellarTestConfig.stellarAssetIssuer;
    it.each([
      [
        "another amount",
        (builder: TransactionBuilder) =>
          builder.addOperation(
            Operation.payment({ destination: issuer, asset: usdb, amount: "163.24" }),
          ),
      ],
      [
        "another destination",
        (builder: TransactionBuilder) =>
          builder.addOperation(
            Operation.payment({
              destination: users.rival.key.publicKey(),
              asset: usdb,
              amount: "88.22",
            }),
          ),
      ],
      [
        "one more operation",
        (builder: TransactionBuilder) =>
          builder
            .addOperation(Operation.payment({ destination: issuer, asset: usdb, amount: "88.22" }))
            .addOperation(Operation.setOptions({ masterWeight: 0 })),
      ],
    ])("with %s is never handed out", async (_name, tamper) => {
      await api(users.host).pix(cpf).expect(200);
      const quoted = await api(users.host).quote({ receiveCents: 50_000 }).expect(201);
      payouts.tamper = tamper;
      const { body } = await api(users.host).authorize(quoted.body.id).expect(502);
      expect(body).toMatchObject({ code: "withdrawal_payment_unexpected" });
      expect(body).not.toHaveProperty("hashToSign");
      expect(errors).toHaveBeenCalledTimes(1);
      await expect(row(quoted.body.id)).resolves.toMatchObject({
        status: "QUOTED",
        preparedEnvelopeXdr: null,
      });
    });
  });

  describe("the signature", () => {
    it("gives BlindPay the payment signed by the producer, with the fee paid by Access", async () => {
      const { id, hash } = await authorized();
      const { body } = await api(users.host).sign(id, hash).expect(200);
      const stored = await row(id);
      expect(body).toMatchObject({
        id,
        status: "processing",
        payoutCode: stored.externalPayoutId,
      });
      expect(payouts.requests).toHaveLength(1);
      const sent = TransactionBuilder.fromXDR(
        payouts.requests[0]!.signedTransaction,
        Networks.TESTNET,
      ) as FeeBumpTransaction;
      expect(sent.feeSource).toBe(stellarTestConfig.stellarSponsorPublicKey);
      expect(sent.innerTransaction.source).toBe(users.host.key.publicKey());
      expect(sent.innerTransaction.hash().toString("hex")).toBe(hash);
      expect((await api(users.host).list().expect(200)).body).toMatchObject([{ id }]);
    });

    it("given twice at once, or again, asks for one payout", async () => {
      const { id, hash } = await authorized();
      const answers = await Promise.all([
        api(users.host).sign(id, hash),
        api(users.host).sign(id, hash),
      ]);
      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      await api(users.host).sign(id, hash).expect(200);
      expect(payouts.requests).toHaveLength(1);
      expect(payouts.created.size).toBe(1);
    });

    it("of another key, or of another hash, moves nothing", async () => {
      const { id, hash } = await authorized();
      const wrong = await api(users.host).sign(id, hash, users.rival.key).expect(400);
      expect(wrong.body.code).toBe("invalid_signature");
      const stale = await api(users.host).sign(id, "ab".repeat(32)).expect(409);
      expect(stale.body.code).toBe("withdrawal_stale");
      expect(payouts.requests).toHaveLength(0);
      await expect(row(id)).resolves.toMatchObject({ status: "SIGNING" });
    });

    it("after the quote expired moves nothing", async () => {
      const { id, hash } = await authorized();
      await backdate(id, { quoteExpiresAt: new Date() });
      expect((await api(users.host).sign(id, hash).expect(409)).body.code).toBe("quote_expired");
      expect(payouts.requests).toHaveLength(0);
    });
  });

  describe("an answer that got lost", () => {
    it("is asked for again with the same key and body, and never becomes a second payout", async () => {
      const { id, hash } = await authorized();
      payouts.after = [failure(undefined)];
      expect((await api(users.host).sign(id, hash).expect(200)).body.status).toBe("submitting");
      // While the first request may still be running, a read does not ask again.
      expect((await api(users.host).read(id).expect(200)).body.status).toBe("submitting");
      expect(payouts.requests).toHaveLength(1);
      const blocked = await api(users.host).quote({ all: true }).expect(409);
      expect(blocked.body.code).toBe("withdrawal_in_progress");

      await backdate(id, { submittedAt: longAgo() });
      expect((await api(users.host).read(id).expect(200)).body.status).toBe("processing");
      expect(payouts.requests).toHaveLength(2);
      expect(payouts.requests[1]).toEqual(payouts.requests[0]);
      expect(payouts.created.size).toBe(1);
    });

    it.each([400, 409])(
      "is found by the quote when BlindPay says it was already used, as a %d",
      async (status) => {
        const { id, hash } = await authorized();
        // 503 is not a refusal: the payout may exist.
        payouts.after = [
          new BlindPayProviderError("create_stellar_payout", true, 503),
          failure(status, "QUOTES_ALREADY_USED"),
        ];
        await api(users.host).sign(id, hash).expect(200);
        await backdate(id, { submittedAt: longAgo() });
        expect((await api(users.host).list().expect(200)).body).toMatchObject([
          { id, status: "processing" },
        ]);
        expect(payouts.created.size).toBe(1);
      },
    );

    it("lets go of the producer when nobody has it and the transaction expired", async () => {
      const { id, hash } = await authorized();
      payouts.before = [failure(undefined), failure(undefined), failure(undefined)];
      await api(users.host).sign(id, hash).expect(200);
      await backdate(id, { submittedAt: longAgo() });
      expect((await api(users.host).read(id).expect(200)).body.status).toBe("submitting");
      await backdate(id, { quoteExpiresAt: new Date(Date.now() - 7 * 60_000) });
      expect((await api(users.host).read(id).expect(200)).body).toMatchObject({
        status: "not_sent",
        failureCode: "payout_unanswered",
      });
      await api(users.host).quote({ all: true }).expect(201);
    });
  });

  describe("a refusal", () => {
    it("ends the withdrawal as not sent, out of the list, and another can be made", async () => {
      const { id, hash } = await authorized();
      payouts.before = [failure(400, "BLOCKCHAIN_TX_FAILED")];
      expect((await api(users.host).sign(id, hash).expect(200)).body).toMatchObject({
        status: "not_sent",
        failureCode: "BLOCKCHAIN_TX_FAILED",
        payoutCode: null,
      });
      expect((await api(users.host).list().expect(200)).body).toEqual([]);
      await api(users.host).quote({ all: true }).expect(201);
    });

    it.each([
      ["the network has the payment", "success" as const, 1],
      ["the network does not answer", new StellarProviderError("get_transaction", true), 0],
    ])("is not believed when %s", async (_name, status, logged) => {
      const { id, hash } = await authorized();
      onNetwork = status;
      payouts.before = [failure(400, "BLOCKCHAIN_TX_FAILED")];
      expect((await api(users.host).sign(id, hash).expect(200)).body.status).toBe("submitting");
      expect(errors).toHaveBeenCalledTimes(logged);
    });
  });

  describe("payout webhooks", () => {
    async function sentWithdrawal() {
      const { id, hash } = await authorized();
      await api(users.host).sign(id, hash).expect(200);
      const { externalPayoutId, externalQuoteId } = await row(id);
      return { id, payoutId: externalPayoutId!, quoteId: externalQuoteId };
    }
    const at = (second: number) => `2026-12-28T19:48:${String(second).padStart(2, "0")}.000Z`;

    it("settles the withdrawal once, whatever the order and the repetition", async () => {
      const { id, payoutId } = await sentWithdrawal();
      const complete = webhook(
        { id: payoutId, status: "completed", updated_at: at(9) },
        "payout.complete",
      );
      await complete().expect(200);
      await complete().expect(200);
      await webhook(
        { id: payoutId, status: "processing", updated_at: at(1) },
        "payout.new",
      )().expect(200);
      await webhook({ id: payoutId, status: "on_hold" })().expect(200);
      await expect(row(id)).resolves.toMatchObject({
        status: "COMPLETED",
        settledAt: new Date(at(9)),
        failureCode: null,
      });
      expect(errors).not.toHaveBeenCalled();
    });

    it("finds the withdrawal by the quote before the answer to its creation", async () => {
      const { id, hash } = await authorized();
      payouts.onCreated = async (payoutId, quoteId) => {
        await webhook(
          { id: payoutId, quote_id: quoteId, status: "completed", updated_at: at(9) },
          "payout.complete",
        )().expect(200);
      };
      // The answer says "processing" and arrives after the payout is complete.
      expect((await api(users.host).sign(id, hash).expect(200)).body.status).toBe("completed");
    });

    it("keeps why the bank refused the Pix", async () => {
      const { id, payoutId } = await sentWithdrawal();
      await webhook({
        id: payoutId,
        status: "refunded",
        updated_at: at(9),
        tracking_payment: { provider_error_reason: "invalid_key" },
      })().expect(200);
      expect((await api(users.host).read(id).expect(200)).body).toMatchObject({
        status: "refunded",
        failureCode: "invalid_key",
      });
    });

    it("takes back a Pix the bank returned after it was delivered", async () => {
      const { id, payoutId } = await sentWithdrawal();
      await webhook({ id: payoutId, status: "completed", updated_at: at(9) })().expect(200);
      await webhook({ id: payoutId, status: "refunded", updated_at: at(30) })().expect(200);
      await expect(row(id)).resolves.toMatchObject({ status: "REFUNDED" });
    });

    it("of a failed payout leaves an error for someone to look at, once", async () => {
      const { id, payoutId } = await sentWithdrawal();
      await webhook({ id: payoutId, status: "failed", updated_at: at(9) })().expect(200);
      await webhook({ id: payoutId, status: "failed", updated_at: at(10) })().expect(200);
      await expect(row(id)).resolves.toMatchObject({
        status: "FAILED",
        failureCode: "payout_failed",
      });
      expect(errors).toHaveBeenCalledTimes(1);
      expect(errors.mock.calls[0]?.[0]).toContain(payoutId);
    });

    it("of a payout that is not ours is only recorded", async () => {
      await webhook({ id: "po_other", quote_id: "qu_other", status: "completed" })().expect(200);
      await webhook({ id: "po_other", status: "teleported" })().expect(200);
      await expect(
        ownerPrisma.blindPayWebhookDelivery.count({ where: { processedAt: null } }),
      ).resolves.toBe(0);
    });

    it("that never came is replaced by a read", async () => {
      const { id, payoutId } = await sentWithdrawal();
      const payout = [...payouts.created.values()].find((created) => created.id === payoutId)!;
      Object.assign(payout, { status: "completed", updatedAt: new Date(at(9)) });
      expect((await api(users.host).read(id).expect(200)).body.status).toBe("completed");
    });
  });

  describe("isolation", () => {
    const as = <T>(
      producerId: string,
      operation: (transaction: Prisma.TransactionClient) => Promise<T>,
    ) =>
      runtimePrisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT set_config('app.current_producer_id', ${producerId}, true)`;
        return operation(transaction);
      });

    it("keeps a withdrawal from another producer, in the API and in the database", async () => {
      const { id, hash } = await authorized();
      await api(users.rival).read(id).expect(404);
      await api(users.rival).authorize(id).expect(404);
      await api(users.rival).sign(id, hash, users.host.key).expect(404);
      const rival = await ownerPrisma.producerProfile.findFirstOrThrow({
        where: { displayName: users.rival.token },
      });
      await expect(as(rival.id, (tx) => tx.withdrawal.count())).resolves.toBe(0);
      await expect(
        as(rival.id, (tx) => tx.withdrawal.updateMany({ data: { status: "NOT_SENT" } })),
      ).resolves.toEqual({ count: 0 });
      expect(payouts.requests).toHaveLength(0);
    });

    it("keeps the amounts and the signed withdrawals from the API's own role", async () => {
      const { id, hash } = await authorized();
      await api(users.host).sign(id, hash).expect(200);
      const { producerId } = await row(id);
      await expect(
        as(producerId, (tx) => tx.withdrawal.updateMany({ data: { senderAmount: 1n } })),
      ).rejects.toThrow(/permission denied/);
      await expect(as(producerId, (tx) => tx.withdrawal.deleteMany())).resolves.toEqual({
        count: 0,
      });
    });

    it("gives the webhook's role the state and nothing else", async () => {
      const { id } = await authorized();
      await expect(
        webhookPrisma.withdrawal.updateMany({ where: { id }, data: { status: "COMPLETED" } }),
      ).resolves.toEqual({ count: 0 });
      await expect(
        webhookPrisma.withdrawal.updateMany({ where: { id }, data: { receiverAmount: 1n } }),
      ).rejects.toThrow(/permission denied/);
      await expect(
        webhookPrisma.withdrawal.findMany({ select: { signedEnvelopeXdr: true } }),
      ).rejects.toThrow(/permission denied/);
    });
  });
});
