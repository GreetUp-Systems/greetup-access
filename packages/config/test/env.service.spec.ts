import { loadApiConfig, loadInfrastructureConfig, loadWorkerConfig } from "../src";

const validEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  API_PORT: "3001",
  DATABASE_URL: "postgresql://test:test@localhost:5433/access_test",
  DATABASE_URL_DIRECT: "postgresql://test:test@localhost:5433/access_test",
  REDIS_URL: "redis://localhost:6380",
  HEALTH_CHECK_TIMEOUT_MS: "500",
  PRIVY_APP_ID: "test-app-id",
  PRIVY_APP_SECRET: "test-app-secret",
  PRIVY_JWT_VERIFICATION_KEY: "test-verification-key",
  PRIVY_API_TIMEOUT_MS: "5000",
  DATABASE_URL_BLINDPAY_WEBHOOK:
    "postgresql://access_blindpay_webhook_login:test@localhost:5433/access_test",
  BLINDPAY_API_KEY: "blindpay-test-key",
  BLINDPAY_INSTANCE_ID: "in_test",
  BLINDPAY_BASE_URL: "https://api.blindpay.com/v1/",
  BLINDPAY_WEBHOOK_SECRET: "whsec_dGVzdA==",
  BLINDPAY_API_TIMEOUT_MS: "5000",
  BLINDPAY_ALLOWED_REDIRECT_ORIGINS: "http://localhost:3000, https://app.example.com/path",
  STELLAR_NETWORK: "testnet",
  STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
  STELLAR_HORIZON_URL: "https://horizon-testnet.stellar.org",
  STELLAR_ASSET_CODE: "USDB",
  STELLAR_ASSET_ISSUER: "GCQSSIMOW5OCGULZATDXKU5MOJBOMFX6G65X6CXZDQ7AIB3SKFUZ67NX",
  STELLAR_USDC_ASSET_ISSUER: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  STELLAR_SPONSOR_PUBLIC_KEY: `G${"A".repeat(55)}`,
  STELLAR_SPONSOR_SECRET_KEY: `S${"A".repeat(55)}`,
  STELLAR_TICKET_CONTRACT_ID: `C${"A".repeat(55)}`,
  TICKET_QR_SECRET: "q".repeat(43),
  API_CORS_ORIGINS: "http://localhost:3000",
};

describe("environment configuration", () => {
  it("loads infrastructure configuration without API-only variables", () => {
    const environment = { ...validEnvironment };
    delete environment.API_PORT;
    delete environment.HEALTH_CHECK_TIMEOUT_MS;
    delete environment.PRIVY_APP_ID;
    delete environment.PRIVY_APP_SECRET;
    delete environment.PRIVY_JWT_VERIFICATION_KEY;
    delete environment.PRIVY_API_TIMEOUT_MS;

    expect(loadInfrastructureConfig(environment)).toEqual({
      appEnv: "test",
      databaseUrl: validEnvironment.DATABASE_URL,
      databaseDirectUrl: validEnvironment.DATABASE_URL_DIRECT,
      redisUrl: validEnvironment.REDIS_URL,
    });
  });

  it("loads the worker configuration with its own database role", () => {
    const contractId = `C${"A".repeat(55)}`;
    const environment = {
      NODE_ENV: "test",
      DATABASE_URL_WORKER: "postgresql://access_worker_login:test@localhost:5433/access_test",
      REDIS_URL: "redis://localhost:6380",
      STELLAR_NETWORK: "testnet",
      STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
      STELLAR_SPONSOR_PUBLIC_KEY: validEnvironment.STELLAR_SPONSOR_PUBLIC_KEY,
      STELLAR_SPONSOR_SECRET_KEY: validEnvironment.STELLAR_SPONSOR_SECRET_KEY,
      STELLAR_TICKET_CONTRACT_ID: contractId,
    };

    expect(loadWorkerConfig(environment)).toMatchObject({
      appEnv: "test",
      databaseWorkerUrl: "postgresql://access_worker_login:test@localhost:5433/access_test",
      redisUrl: "redis://localhost:6380",
      stellarNetwork: "testnet",
      stellarTicketContractId: contractId,
    });
    for (const key of ["DATABASE_URL_WORKER", "STELLAR_TICKET_CONTRACT_ID", "STELLAR_NETWORK"]) {
      expect(() => loadWorkerConfig({ ...environment, [key]: "invalid" })).toThrow(key);
    }
    expect(() => loadWorkerConfig({ ...environment, NODE_ENV: "production" })).toThrow(
      "STELLAR_SPONSOR_SECRET_KEY",
    );
  });

  it("enables worker e-mail only with all three settings, and always in production", () => {
    const environment = {
      NODE_ENV: "development",
      DATABASE_URL_WORKER: "postgresql://access_worker_login:test@localhost:5433/access_test",
      REDIS_URL: "redis://localhost:6380",
      STELLAR_NETWORK: "testnet",
      STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
      STELLAR_SPONSOR_PUBLIC_KEY: validEnvironment.STELLAR_SPONSOR_PUBLIC_KEY,
      STELLAR_SPONSOR_SECRET_KEY: validEnvironment.STELLAR_SPONSOR_SECRET_KEY,
      STELLAR_TICKET_CONTRACT_ID: `C${"A".repeat(55)}`,
    };
    const email = {
      RESEND_API_KEY: "re_test",
      EMAIL_FROM: "Access <ingressos@example.com>",
      APP_PUBLIC_URL: "https://app.example.com/",
    };

    // Empty, as in .env.example.
    expect(
      loadWorkerConfig({ ...environment, RESEND_API_KEY: "", EMAIL_FROM: "", APP_PUBLIC_URL: "" })
        .email,
    ).toBeUndefined();
    expect(loadWorkerConfig({ ...environment, ...email }).email).toEqual({
      resendApiKey: "re_test",
      from: "Access <ingressos@example.com>",
      appPublicUrl: "https://app.example.com",
    });
    expect(() => loadWorkerConfig({ ...environment, RESEND_API_KEY: "re_test" })).toThrow(
      "EMAIL_FROM",
    );
    expect(() => loadWorkerConfig({ ...environment, ...email, APP_PUBLIC_URL: "ftp://x" })).toThrow(
      "APP_PUBLIC_URL",
    );
    expect(() =>
      loadWorkerConfig({ ...environment, NODE_ENV: "production", STELLAR_SPONSOR_SECRET_KEY: "" }),
    ).toThrow("RESEND_API_KEY");
  });

  it("reads the CORS origins, required outside development", () => {
    expect(
      loadApiConfig({
        ...validEnvironment,
        API_CORS_ORIGINS: "http://localhost:3000/, https://app.example.com",
      }).corsOrigins,
    ).toEqual(["http://localhost:3000", "https://app.example.com"]);
    expect(() => loadApiConfig({ ...validEnvironment, API_CORS_ORIGINS: "" })).toThrow(
      "API_CORS_ORIGINS",
    );
    expect(
      loadApiConfig({
        ...validEnvironment,
        NODE_ENV: "development",
        API_CORS_ORIGINS: "",
        STELLAR_SPONSOR_SECRET_KEY: validEnvironment.STELLAR_SPONSOR_SECRET_KEY,
      }).corsOrigins,
    ).toEqual([]);
  });

  it("enables cover storage only with all five R2 settings, and always in production", () => {
    const r2 = {
      R2_ACCOUNT_ID: "a".repeat(32),
      R2_ACCESS_KEY_ID: ["r2", "test", "access"].join("-"),
      R2_SECRET_ACCESS_KEY: ["r2", "test", "credential"].join("-"),
      R2_BUCKET: "access-covers",
      R2_PUBLIC_BASE_URL: "https://covers.example.com/",
    };

    expect(loadApiConfig(validEnvironment).coverStorage).toBeUndefined();
    const empty = Object.fromEntries(Object.keys(r2).map((name) => [name, ""]));
    expect(loadApiConfig({ ...validEnvironment, ...empty }).coverStorage).toBeUndefined();
    expect(loadApiConfig({ ...validEnvironment, ...r2 }).coverStorage).toEqual({
      accountId: r2.R2_ACCOUNT_ID,
      accessKeyId: r2.R2_ACCESS_KEY_ID,
      secretAccessKey: r2.R2_SECRET_ACCESS_KEY,
      bucket: "access-covers",
      publicBaseUrl: "https://covers.example.com",
    });
    expect(() => loadApiConfig({ ...validEnvironment, R2_BUCKET: "access-covers" })).toThrow(
      "R2_ACCOUNT_ID",
    );
    expect(() =>
      loadApiConfig({
        ...validEnvironment,
        ...r2,
        R2_PUBLIC_BASE_URL: "http://covers.example.com",
      }),
    ).toThrow("R2_PUBLIC_BASE_URL");
    expect(() =>
      loadApiConfig({
        ...validEnvironment,
        NODE_ENV: "production",
        STELLAR_SPONSOR_SECRET_KEY: "",
      }),
    ).toThrow("R2_ACCOUNT_ID");
  });

  it("defaults the Pix limits to R$ 60 per ticket and R$ 40 mil per order (D-26)", () => {
    expect(loadApiConfig(validEnvironment)).toMatchObject({
      ticketMinPriceCents: 6_000,
      purchaseMaxTotalCents: 4_000_000,
    });
    expect(
      loadApiConfig({
        ...validEnvironment,
        TICKET_MIN_PRICE_CENTS: "6500",
        PURCHASE_MAX_TOTAL_CENTS: "3000000",
      }),
    ).toMatchObject({ ticketMinPriceCents: 6_500, purchaseMaxTotalCents: 3_000_000 });
    expect(() => loadApiConfig({ ...validEnvironment, TICKET_MIN_PRICE_CENTS: "0" })).toThrow(
      "TICKET_MIN_PRICE_CENTS",
    );
  });

  it("requires a ticket QR secret of at least 32 bytes and the ticket contract", () => {
    expect(loadApiConfig(validEnvironment)).toMatchObject({
      ticketQrSecret: validEnvironment.TICKET_QR_SECRET,
      stellarTicketContractId: validEnvironment.STELLAR_TICKET_CONTRACT_ID,
    });
    expect(() => loadApiConfig({ ...validEnvironment, TICKET_QR_SECRET: "q".repeat(42) })).toThrow(
      "TICKET_QR_SECRET",
    );
    expect(() =>
      loadApiConfig({ ...validEnvironment, TICKET_QR_SECRET: "not base64url!" }),
    ).toThrow("TICKET_QR_SECRET");
  });

  it("coerces API port and health timeout to numbers", () => {
    expect(loadApiConfig(validEnvironment)).toMatchObject({
      apiPort: 3001,
      healthCheckTimeoutMs: 500,
      privyApiTimeoutMs: 5000,
      blindPayApiTimeoutMs: 5000,
      blindPayBaseUrl: "https://api.blindpay.com/v1",
      blindPayAllowedRedirectOrigins: ["http://localhost:3000", "https://app.example.com"],
      stellarNetwork: "testnet",
      stellarAssetCode: "USDB",
      stellarUsdcAssetIssuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
      blindPayPartnerFeeId: undefined,
      ticketMinPriceCents: 6_000,
      purchaseMaxTotalCents: 4_000_000,
    });
  });

  it("allows the BlindPay webhook to remain disabled in development", () => {
    const environment: NodeJS.ProcessEnv = { ...validEnvironment, NODE_ENV: "development" };
    delete environment.DATABASE_URL_BLINDPAY_WEBHOOK;
    delete environment.BLINDPAY_WEBHOOK_SECRET;

    expect(loadApiConfig(environment)).toMatchObject({
      databaseBlindPayWebhookUrl: undefined,
      blindPayWebhookSecret: undefined,
    });
  });

  it("requires both webhook settings when either one is configured", () => {
    const withoutSecret: NodeJS.ProcessEnv = { ...validEnvironment, NODE_ENV: "development" };
    delete withoutSecret.BLINDPAY_WEBHOOK_SECRET;
    expect(() => loadApiConfig(withoutSecret)).toThrow("BLINDPAY_WEBHOOK_SECRET");

    const withoutDatabase: NodeJS.ProcessEnv = {
      ...validEnvironment,
      NODE_ENV: "development",
    };
    delete withoutDatabase.DATABASE_URL_BLINDPAY_WEBHOOK;
    expect(() => loadApiConfig(withoutDatabase)).toThrow("DATABASE_URL_BLINDPAY_WEBHOOK");
  });

  it("reports missing variable names without exposing another variable value", () => {
    const environment = { ...validEnvironment };
    const secretUrl = environment.DATABASE_URL_DIRECT;
    delete environment.DATABASE_URL;

    expect(() => loadInfrastructureConfig(environment)).toThrow("DATABASE_URL");

    try {
      loadInfrastructureConfig(environment);
    } catch (error) {
      expect(String(error)).not.toContain(secretUrl);
    }
  });

  it.each([
    ["API_PORT", "0"],
    ["API_PORT", "65536"],
    ["HEALTH_CHECK_TIMEOUT_MS", "99"],
    ["HEALTH_CHECK_TIMEOUT_MS", "not-a-number"],
    ["PRIVY_API_TIMEOUT_MS", "99"],
    ["PRIVY_API_TIMEOUT_MS", "not-a-number"],
    ["BLINDPAY_API_TIMEOUT_MS", "99"],
    ["BLINDPAY_API_TIMEOUT_MS", "not-a-number"],
  ])("rejects invalid %s", (key, value) => {
    expect(() => loadApiConfig({ ...validEnvironment, [key]: value })).toThrow(key);
  });

  it.each(["PRIVY_APP_ID", "PRIVY_APP_SECRET", "PRIVY_JWT_VERIFICATION_KEY"])(
    "requires %s for the API",
    (key) => {
      const environment = { ...validEnvironment };
      delete environment[key];

      expect(() => loadApiConfig(environment)).toThrow(key);
    },
  );

  it.each([
    "DATABASE_URL_BLINDPAY_WEBHOOK",
    "BLINDPAY_API_KEY",
    "BLINDPAY_INSTANCE_ID",
    "BLINDPAY_BASE_URL",
    "BLINDPAY_WEBHOOK_SECRET",
    "BLINDPAY_ALLOWED_REDIRECT_ORIGINS",
    "STELLAR_NETWORK",
    "STELLAR_RPC_URL",
    "STELLAR_HORIZON_URL",
    "STELLAR_ASSET_CODE",
    "STELLAR_ASSET_ISSUER",
    "STELLAR_USDC_ASSET_ISSUER",
    "STELLAR_SPONSOR_PUBLIC_KEY",
    "STELLAR_SPONSOR_SECRET_KEY",
  ])("requires %s for the API", (key) => {
    const environment = { ...validEnvironment };
    delete environment[key];

    expect(() => loadApiConfig(environment)).toThrow(key);
  });

  it("rejects Pubnet, a different asset or issuer and a local production signer", () => {
    expect(() => loadApiConfig({ ...validEnvironment, STELLAR_NETWORK: "public" })).toThrow(
      "STELLAR_NETWORK",
    );
    expect(() => loadApiConfig({ ...validEnvironment, STELLAR_ASSET_CODE: "USDC" })).toThrow(
      "STELLAR_ASSET_CODE",
    );
    expect(() =>
      loadApiConfig({
        ...validEnvironment,
        STELLAR_USDC_ASSET_ISSUER: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
      }),
    ).toThrow("STELLAR_USDC_ASSET_ISSUER");
    expect(() => loadApiConfig({ ...validEnvironment, NODE_ENV: "production" })).toThrow(
      "STELLAR_SPONSOR_SECRET_KEY",
    );
  });

  describe("APP_ENV (SPEC-013 §5)", () => {
    const stagingApi: NodeJS.ProcessEnv = {
      ...validEnvironment,
      NODE_ENV: "production",
      APP_ENV: "staging",
      API_CORS_ORIGINS: "https://web.example.com",
      BLINDPAY_ALLOWED_REDIRECT_ORIGINS: "https://web.example.com",
      R2_ACCOUNT_ID: "a".repeat(32),
      R2_ACCESS_KEY_ID: ["r2", "test", "access"].join("-"),
      R2_SECRET_ACCESS_KEY: ["r2", "test", "credential"].join("-"),
      R2_BUCKET: "access-covers",
      R2_PUBLIC_BASE_URL: "https://covers.example.com",
    };
    const stagingWorker: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      APP_ENV: "staging",
      DATABASE_URL_WORKER: "postgresql://access_worker_login:test@localhost:5433/access_test",
      REDIS_URL: "redis://localhost:6380",
      STELLAR_NETWORK: "testnet",
      STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
      STELLAR_SPONSOR_PUBLIC_KEY: validEnvironment.STELLAR_SPONSOR_PUBLIC_KEY,
      STELLAR_SPONSOR_SECRET_KEY: validEnvironment.STELLAR_SPONSOR_SECRET_KEY,
      STELLAR_TICKET_CONTRACT_ID: validEnvironment.STELLAR_TICKET_CONTRACT_ID,
      RESEND_API_KEY: "re_test",
      EMAIL_FROM: "Access <onboarding@resend.dev>",
      APP_PUBLIC_URL: "https://web.example.com",
    };

    it("follows NODE_ENV when it is left out or empty", () => {
      expect(loadApiConfig(validEnvironment).appEnv).toBe("test");
      expect(loadApiConfig({ ...validEnvironment, APP_ENV: "" }).appEnv).toBe("test");
      expect(loadApiConfig({ ...validEnvironment, NODE_ENV: "development" }).appEnv).toBe(
        "development",
      );
    });

    it("runs Staging with the Testnet signer and every provider on", () => {
      expect(loadApiConfig(stagingApi)).toMatchObject({
        appEnv: "staging",
        stellarNetwork: "testnet",
        stellarSponsorSecretKey: validEnvironment.STELLAR_SPONSOR_SECRET_KEY,
      });
      expect(loadWorkerConfig(stagingWorker)).toMatchObject({
        appEnv: "staging",
        email: { appPublicUrl: "https://web.example.com" },
      });
    });

    it.each([
      "STELLAR_SPONSOR_SECRET_KEY",
      "DATABASE_URL_BLINDPAY_WEBHOOK",
      "BLINDPAY_WEBHOOK_SECRET",
      "API_CORS_ORIGINS",
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_BUCKET",
      "R2_PUBLIC_BASE_URL",
    ])("requires %s for the API in Staging", (key) => {
      expect(() => loadApiConfig({ ...stagingApi, [key]: "" })).toThrow(key);
    });

    it.each(["STELLAR_SPONSOR_SECRET_KEY", "RESEND_API_KEY", "EMAIL_FROM", "APP_PUBLIC_URL"])(
      "requires %s for the workers in Staging",
      (key) => {
        expect(() => loadWorkerConfig({ ...stagingWorker, [key]: "" })).toThrow(key);
      },
    );

    it("refuses another network and plain http in Staging", () => {
      expect(() => loadApiConfig({ ...stagingApi, STELLAR_NETWORK: "public" })).toThrow(
        "STELLAR_NETWORK",
      );
      expect(() => loadWorkerConfig({ ...stagingWorker, STELLAR_NETWORK: "public" })).toThrow(
        "STELLAR_NETWORK",
      );
      for (const key of ["API_CORS_ORIGINS", "BLINDPAY_ALLOWED_REDIRECT_ORIGINS"]) {
        expect(() =>
          loadApiConfig({ ...stagingApi, [key]: "https://web.example.com, http://localhost:3000" }),
        ).toThrow(key);
        expect(() => loadApiConfig({ ...stagingApi, [key]: "not a url" })).toThrow(key);
      }
      expect(() =>
        loadWorkerConfig({ ...stagingWorker, APP_PUBLIC_URL: "http://web.example.com" }),
      ).toThrow("APP_PUBLIC_URL");
    });

    it("keeps production closed, named or implied by NODE_ENV", () => {
      for (const APP_ENV of ["production", "", undefined]) {
        expect(() => loadApiConfig({ ...stagingApi, APP_ENV })).toThrow(
          "STELLAR_SPONSOR_SECRET_KEY",
        );
        expect(() => loadWorkerConfig({ ...stagingWorker, APP_ENV })).toThrow(
          "STELLAR_SPONSOR_SECRET_KEY",
        );
      }
    });

    it.each([
      ["development", "staging"],
      ["test", "staging"],
      ["development", "production"],
      ["production", "development"],
      ["production", "test"],
      ["test", "development"],
    ])("refuses NODE_ENV=%s with APP_ENV=%s", (NODE_ENV, APP_ENV) => {
      expect(() => loadApiConfig({ ...stagingApi, NODE_ENV, APP_ENV })).toThrow("APP_ENV");
      expect(() => loadWorkerConfig({ ...stagingWorker, NODE_ENV, APP_ENV })).toThrow("APP_ENV");
    });

    it("refuses an unknown environment", () => {
      expect(() => loadApiConfig({ ...stagingApi, APP_ENV: "homolog" })).toThrow("APP_ENV");
    });
  });
});
