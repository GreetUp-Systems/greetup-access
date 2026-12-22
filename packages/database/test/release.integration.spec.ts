import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

import { PrismaClient } from "@prisma/client";

// A database with no Access role, as the hosting hands it over (docker-compose.test.yml).
const ownerUrl = "postgresql://owner:owner@localhost:5434/access_hosted";
const script = resolve(__dirname, "../scripts/release.mjs");

const newPassword = (): string => randomBytes(32).toString("base64url");
const urlFor = (login: string, password: string): string =>
  `postgresql://${login}:${password}@localhost:5434/access_hosted`;

function environmentWith(password: string): Record<string, string> {
  return {
    DATABASE_URL_DIRECT: ownerUrl,
    DATABASE_URL: urlFor("access_runtime", password),
    DATABASE_URL_BLINDPAY_WEBHOOK: urlFor("access_blindpay_webhook_login", password),
    DATABASE_URL_WORKER: urlFor("access_worker_login", password),
  };
}

function release(environment: Record<string, string>): { status: number | null; output: string } {
  const result = spawnSync(process.execPath, [script], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...environment },
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

async function query<T>(url: string, sql: string): Promise<T[]> {
  const prisma = new PrismaClient({ datasourceUrl: url, log: [] });
  try {
    return await prisma.$queryRawUnsafe<T[]>(sql);
  } finally {
    await prisma.$disconnect();
  }
}

describe("hosted database release (SPEC-013 §6)", () => {
  const first = newPassword();
  const second = newPassword();

  beforeAll(async () => {
    // The container keeps its data between local runs.
    const [{ count }] = (await query<{ count: number }>(
      ownerUrl,
      "SELECT count(*)::int AS count FROM pg_roles WHERE rolname LIKE 'access_%'",
    )) as [{ count: number }];
    if (count > 0) {
      await query(ownerUrl, "DROP SCHEMA public CASCADE");
      await query(ownerUrl, "CREATE SCHEMA public");
      for (const role of [
        "access_runtime",
        "access_blindpay_webhook_login",
        "access_worker_login",
        "access_app_runtime",
        "access_blindpay_webhook",
        "access_worker",
        "access_checkout",
      ]) {
        await query(ownerUrl, `DROP OWNED BY ${role}`);
        await query(ownerUrl, `DROP ROLE ${role}`);
      }
    }
  });

  it("refuses weak or missing passwords and another login before touching the database", async () => {
    const environment = environmentWith(first);
    for (const [variable, value, message] of [
      ["DATABASE_URL", urlFor("access_runtime", "access_runtime"), "at least 32 characters"],
      ["DATABASE_URL_WORKER", "", "DATABASE_URL_WORKER is missing"],
      ["DATABASE_URL_BLINDPAY_WEBHOOK", urlFor("owner", first), "must connect as"],
    ] as const) {
      const result = release({ ...environment, [variable]: value });
      expect(result.status).toBe(1);
      expect(result.output).toContain(message);
    }
    expect(
      await query(ownerUrl, "SELECT rolname FROM pg_roles WHERE rolname LIKE 'access_%'"),
    ).toEqual([]);
  });

  it("creates the roles on an empty database and applies the migrations", async () => {
    const result = release(environmentWith(first));

    expect(result).toMatchObject({ status: 0 });
    expect(result.output).toContain("Database roles are ready.");
    expect(result.output).not.toContain(first);
    for (const url of Object.values(environmentWith(first))) {
      await expect(query(url, "SELECT 1 AS one")).resolves.toEqual([{ one: 1 }]);
    }
  });

  it("gives no login more than its restricted group", async () => {
    const privileges = await query(
      ownerUrl,
      `SELECT rolname, rolcanlogin, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication
         FROM pg_roles WHERE rolname LIKE 'access_%' ORDER BY rolname`,
    );
    const restricted = {
      rolsuper: false,
      rolbypassrls: false,
      rolcreatedb: false,
      rolcreaterole: false,
      rolreplication: false,
    };
    expect(privileges).toEqual([
      { rolname: "access_app_runtime", rolcanlogin: false, ...restricted },
      { rolname: "access_blindpay_webhook", rolcanlogin: false, ...restricted },
      { rolname: "access_blindpay_webhook_login", rolcanlogin: true, ...restricted },
      // Created by the purchases migration, for the checkout's stock functions.
      { rolname: "access_checkout", rolcanlogin: false, ...restricted },
      { rolname: "access_runtime", rolcanlogin: true, ...restricted },
      { rolname: "access_worker", rolcanlogin: false, ...restricted },
      { rolname: "access_worker_login", rolcanlogin: true, ...restricted },
    ]);
  });

  it("keeps RLS on for the runtime login", async () => {
    const userId = "11111111-1111-4111-8111-111111111111";
    await query(
      ownerUrl,
      `INSERT INTO users (id, privy_user_id, email, updated_at)
         VALUES ('${userId}', 'did:privy:rls', 'rls@example.com', now())`,
    );
    await query(
      ownerUrl,
      `INSERT INTO producer_profiles (id, user_id, display_name, updated_at)
         VALUES (gen_random_uuid(), '${userId}', 'Casa Fluida', now())`,
    );

    const count = "SELECT count(*)::int AS count FROM producer_profiles";
    expect(await query(ownerUrl, count)).toEqual([{ count: 1 }]);
    expect(await query(urlFor("access_runtime", first), count)).toEqual([{ count: 0 }]);
  });

  it("runs again without changes and takes a new password", async () => {
    expect(release(environmentWith(first)).status).toBe(0);
    const rotated = release(environmentWith(second));

    expect(rotated.status).toBe(0);
    expect(rotated.output).toContain("No pending migrations to apply.");
    await expect(query(urlFor("access_runtime", second), "SELECT 1 AS one")).resolves.toEqual([
      { one: 1 },
    ]);
    await expect(query(urlFor("access_runtime", first), "SELECT 1")).rejects.toThrow();
  });

  it("fails without quoting a password when the owner cannot connect", () => {
    const result = release({
      ...environmentWith(second),
      DATABASE_URL_DIRECT: "postgresql://owner:wrong-owner-password@localhost:5434/access_hosted",
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain("The database roles could not be prepared");
    expect(result.output).not.toContain("wrong-owner-password");
    expect(result.output).not.toContain(second);
  });
});
