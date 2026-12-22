import { z } from "zod";

function isHttpOriginList(value: string): boolean {
  try {
    const origins = value.split(",").map((item) => new URL(item.trim()));
    return origins.length > 0 && origins.every((url) => ["http:", "https:"].includes(url.protocol));
  } catch {
    return false;
  }
}

const nodeEnvironment = z.enum(["development", "test", "production"]);
// Where Access runs (SPEC-013 §5, D-32). NODE_ENV stays technical: Staging runs with it in
// production. Left out, NODE_ENV answers, so production without APP_ENV stays closed.
const appEnvironment = z.enum(["development", "test", "staging", "production"]);
const optionalAppEnvironment = z.union([appEnvironment, z.literal("")]).optional();

export type AppEnvironment = z.infer<typeof appEnvironment>;

interface EnvironmentNames {
  NODE_ENV: z.infer<typeof nodeEnvironment>;
  APP_ENV?: AppEnvironment | "" | undefined;
}

export function resolveAppEnvironment(environment: EnvironmentNames): AppEnvironment {
  return environment.APP_ENV || environment.NODE_ENV;
}

/** Staging and production: reached from the internet, with every provider on. */
function isHosted(environment: EnvironmentNames): boolean {
  return ["staging", "production"].includes(resolveAppEnvironment(environment));
}

function isHttpsOnly(value: string): boolean {
  return value.split(",").every((item) => /^https:\/\//i.test(item.trim()));
}

function addIssue(context: z.RefinementCtx, name: string, message: string): void {
  context.addIssue({ code: z.ZodIssueCode.custom, path: [name], message });
}

function checkAppEnvironment(environment: EnvironmentNames, context: z.RefinementCtx): void {
  const appEnv = resolveAppEnvironment(environment);
  const expected = appEnv === "staging" ? "production" : appEnv;
  if (environment.NODE_ENV !== expected) {
    addIssue(context, "APP_ENV", `requires NODE_ENV=${expected}`);
  }
}

// The platform signer (ADR-010, D-24): Testnet everywhere but production, which refuses it until
// the explicit Pubnet step.
function checkSponsorSecret(
  environment: EnvironmentNames & { STELLAR_SPONSOR_SECRET_KEY?: string | undefined },
  context: z.RefinementCtx,
): void {
  const production = resolveAppEnvironment(environment) === "production";
  if (production && environment.STELLAR_SPONSOR_SECRET_KEY) {
    addIssue(context, "STELLAR_SPONSOR_SECRET_KEY", "is forbidden in production");
  }
  if (!production && !environment.STELLAR_SPONSOR_SECRET_KEY) {
    addIssue(context, "STELLAR_SPONSOR_SECRET_KEY", "is required outside production");
  }
}

export const infrastructureEnvironmentSchema = z.object({
  NODE_ENV: nodeEnvironment,
  APP_ENV: optionalAppEnvironment,
  DATABASE_URL: z.string().url(),
  DATABASE_URL_DIRECT: z.string().url(),
  REDIS_URL: z
    .string()
    .url()
    .refine((value) => value.startsWith("redis://") || value.startsWith("rediss://"), {
      message: "must use the redis or rediss protocol",
    }),
});

const optionalWebhookDatabaseUrl = z.union([z.string().url(), z.literal("")]).optional();
const optionalWebhookSecret = z.union([z.string().startsWith("whsec_"), z.literal("")]).optional();
const stellarPublicKey = z.string().regex(/^G[A-Z2-7]{55}$/);
const stellarSecretKey = z.string().regex(/^S[A-Z2-7]{55}$/);
const stellarContractId = z.string().regex(/^C[A-Z2-7]{55}$/);
// 32 random bytes or more, base64url-encoded (SPEC-008 §6).
const ticketQrSecret = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43,}$/, "must be at least 32 bytes in base64url");
// Cloudflare R2 for event covers (D-30): all five or none; required in Staging and production.
const optional = <T extends z.ZodTypeAny>(schema: T) => z.union([schema, z.literal("")]).optional();
const r2Variables = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_BASE_URL",
] as const;
const stellarTestnetUsdbIssuer = "GCQSSIMOW5OCGULZATDXKU5MOJBOMFX6G65X6CXZDQ7AIB3SKFUZ67NX";
const stellarTestnetUsdcIssuer = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

export const apiEnvironmentSchema = infrastructureEnvironmentSchema
  .extend({
    API_PORT: z.coerce.number().int().min(1).max(65_535),
    HEALTH_CHECK_TIMEOUT_MS: z.coerce.number().int().min(100).max(30_000),
    PRIVY_APP_ID: z.string().min(1),
    PRIVY_APP_SECRET: z.string().min(1),
    PRIVY_JWT_VERIFICATION_KEY: z.string().min(1),
    PRIVY_API_TIMEOUT_MS: z.coerce.number().int().min(100).max(30_000),
    DATABASE_URL_BLINDPAY_WEBHOOK: optionalWebhookDatabaseUrl,
    BLINDPAY_API_KEY: z.string().min(1),
    BLINDPAY_INSTANCE_ID: z.string().startsWith("in_"),
    BLINDPAY_BASE_URL: z.string().url(),
    BLINDPAY_WEBHOOK_SECRET: optionalWebhookSecret,
    BLINDPAY_API_TIMEOUT_MS: z.coerce.number().int().min(100).max(30_000),
    BLINDPAY_ALLOWED_REDIRECT_ORIGINS: z.string().min(1).refine(isHttpOriginList),
    // Browser origins allowed to call the API (SPEC-014): the web app.
    API_CORS_ORIGINS: z.union([z.string().refine(isHttpOriginList), z.literal("")]).optional(),
    BLINDPAY_PARTNER_FEE_ID: z.union([z.string().startsWith("pf_"), z.literal("")]).optional(),
    // Pix limits are US$ 10 to US$ 10,000 at the current rate (D-26): the minimum ticket price and
    // the order ceiling keep a margin for the rate, in BRL cents.
    TICKET_MIN_PRICE_CENTS: z.coerce.number().int().min(1).default(6_000),
    PURCHASE_MAX_TOTAL_CENTS: z.coerce.number().int().min(1).max(2_147_483_647).default(4_000_000),
    STELLAR_NETWORK: z.literal("testnet"),
    STELLAR_RPC_URL: z.literal("https://soroban-testnet.stellar.org"),
    STELLAR_HORIZON_URL: z.literal("https://horizon-testnet.stellar.org"),
    STELLAR_ASSET_CODE: z.literal("USDB"),
    STELLAR_ASSET_ISSUER: z.literal(stellarTestnetUsdbIssuer),
    STELLAR_USDC_ASSET_ISSUER: z.literal(stellarTestnetUsdcIssuer),
    STELLAR_SPONSOR_PUBLIC_KEY: stellarPublicKey,
    STELLAR_SPONSOR_SECRET_KEY: stellarSecretKey.optional(),
    STELLAR_TICKET_CONTRACT_ID: stellarContractId,
    TICKET_QR_SECRET: ticketQrSecret,
    R2_ACCOUNT_ID: optional(z.string().regex(/^[a-f0-9]{32}$/)),
    R2_ACCESS_KEY_ID: optional(z.string().min(1)),
    R2_SECRET_ACCESS_KEY: optional(z.string().min(1)),
    R2_BUCKET: optional(z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)),
    R2_PUBLIC_BASE_URL: optional(z.string().url().refine(isHttpsOnly)),
  })
  .superRefine((environment, context) => {
    checkAppEnvironment(environment, context);
    const hosted = isHosted(environment);

    const r2Configured = r2Variables.filter((name) => Boolean(environment[name]));
    if (hosted || r2Configured.length > 0) {
      for (const name of r2Variables) {
        if (!environment[name]) {
          addIssue(context, name, "is required when cover storage is enabled");
        }
      }
    }

    const development = resolveAppEnvironment(environment) === "development";
    if (!development && !environment.API_CORS_ORIGINS) {
      addIssue(context, "API_CORS_ORIGINS", "is required outside development");
    }
    if (hosted) {
      for (const name of ["API_CORS_ORIGINS", "BLINDPAY_ALLOWED_REDIRECT_ORIGINS"] as const) {
        const origins = environment[name];
        if (origins && !isHttpsOnly(origins)) {
          addIssue(context, name, "must use https in a hosted environment");
        }
      }
    }

    const databaseConfigured = Boolean(environment.DATABASE_URL_BLINDPAY_WEBHOOK);
    const secretConfigured = Boolean(environment.BLINDPAY_WEBHOOK_SECRET);
    if ((!development || secretConfigured) && !databaseConfigured) {
      addIssue(
        context,
        "DATABASE_URL_BLINDPAY_WEBHOOK",
        "is required when the BlindPay webhook is enabled",
      );
    }
    if ((!development || databaseConfigured) && !secretConfigured) {
      addIssue(
        context,
        "BLINDPAY_WEBHOOK_SECRET",
        "is required when the BlindPay webhook is enabled",
      );
    }

    checkSponsorSecret(environment, context);
  });

const optionalResendApiKey = z.union([z.string().startsWith("re_"), z.literal("")]).optional();
const optionalEmailFrom = z.union([z.string().includes("@"), z.literal("")]).optional();
const optionalPublicUrl = z
  .union([
    z
      .string()
      .url()
      // A pattern, not new URL(): refine also runs on a value that .url() refused, such as "".
      .refine((value) => /^https?:\/\//i.test(value)),
    z.literal(""),
  ])
  .optional();
const emailVariables = ["RESEND_API_KEY", "EMAIL_FROM", "APP_PUBLIC_URL"] as const;

// Worker processes connect with their own restricted role and mint as the platform account
// (SPEC-005 §13–14). The local signer follows the same fail-closed rules as the API (ADR-010).
export const workerEnvironmentSchema = z
  .object({
    NODE_ENV: nodeEnvironment,
    APP_ENV: optionalAppEnvironment,
    DATABASE_URL_WORKER: z.string().url(),
    REDIS_URL: infrastructureEnvironmentSchema.shape.REDIS_URL,
    STELLAR_NETWORK: z.literal("testnet"),
    STELLAR_RPC_URL: z.literal("https://soroban-testnet.stellar.org"),
    STELLAR_SPONSOR_PUBLIC_KEY: stellarPublicKey,
    STELLAR_SPONSOR_SECRET_KEY: stellarSecretKey.optional(),
    STELLAR_TICKET_CONTRACT_ID: stellarContractId,
    RESEND_API_KEY: optionalResendApiKey,
    EMAIL_FROM: optionalEmailFrom,
    APP_PUBLIC_URL: optionalPublicUrl,
  })
  .superRefine((environment, context) => {
    checkAppEnvironment(environment, context);

    // E-mail is all or nothing; left empty it is off and ticket.issued waits in the Outbox
    // (SPEC-008 §8). Staging and production always send.
    const hosted = isHosted(environment);
    const configured = emailVariables.filter((name) => Boolean(environment[name]));
    if (hosted || configured.length > 0) {
      for (const name of emailVariables) {
        if (!environment[name]) {
          addIssue(context, name, "is required when e-mail is enabled");
        }
      }
    }
    if (hosted && environment.APP_PUBLIC_URL && !isHttpsOnly(environment.APP_PUBLIC_URL)) {
      addIssue(context, "APP_PUBLIC_URL", "must use https in a hosted environment");
    }

    checkSponsorSecret(environment, context);
  });
