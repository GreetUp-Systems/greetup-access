// Prepares a hosted database before each deploy (SPEC-013 §6): creates or updates the restricted
// login roles, then applies the migrations, which grant to them. Runs as the database owner
// (DATABASE_URL_DIRECT). Each login's password comes from its own connection URL, so it lives in one
// place, and nothing here prints a URL or a password. Locally the roles come from docker/postgres.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { PrismaClient } from "@prisma/client";

const roles = [
  { group: "access_app_runtime", login: "access_runtime", variable: "DATABASE_URL" },
  {
    group: "access_blindpay_webhook",
    login: "access_blindpay_webhook_login",
    variable: "DATABASE_URL_BLINDPAY_WEBHOOK",
  },
  { group: "access_worker", login: "access_worker_login", variable: "DATABASE_URL_WORKER" },
];

// Long enough to refuse every password of docker/postgres and of the test database.
const minimumPasswordLength = 32;

class ReleaseError extends Error {}

function credentials({ login, variable }) {
  let url;
  try {
    url = new URL(process.env[variable] ?? "");
  } catch {
    throw new ReleaseError(`${variable} is missing or is not a URL.`);
  }
  if (decodeURIComponent(url.username) !== login) {
    throw new ReleaseError(`${variable} must connect as ${login}.`);
  }
  const password = decodeURIComponent(url.password);
  if (password.length < minimumPasswordLength) {
    throw new ReleaseError(
      `The password in ${variable} must have at least ${minimumPasswordLength} characters.`,
    );
  }
  return password;
}

// The values go through settings of the transaction and format(), never into the SQL text.
const provisionRole = `
DO $$
DECLARE
  group_role text := current_setting('access.group_role');
  login_role text := current_setting('access.login_role');
  restricted text := 'NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = group_role) THEN
    EXECUTE format('CREATE ROLE %I', group_role);
  END IF;
  EXECUTE format('ALTER ROLE %I NOLOGIN %s', group_role, restricted);

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = login_role) THEN
    EXECUTE format('CREATE ROLE %I', login_role);
  END IF;
  EXECUTE format(
    'ALTER ROLE %I LOGIN %s PASSWORD %L',
    login_role, restricted, current_setting('access.login_password')
  );
  EXECUTE format('GRANT %I TO %I', group_role, login_role);
END
$$`;

async function provisionRoles() {
  const logins = roles.map((role) => ({ ...role, password: credentials(role) }));
  const prisma = new PrismaClient({
    datasourceUrl: process.env.DATABASE_URL_DIRECT,
    log: [],
  });
  try {
    await prisma.$transaction(async (transaction) => {
      for (const { group, login, password } of logins) {
        await transaction.$queryRaw`
          SELECT set_config('access.group_role', ${group}, true),
                 set_config('access.login_role', ${login}, true),
                 set_config('access.login_password', ${password}, true)`;
        await transaction.$executeRawUnsafe(provisionRole);
      }
    });
  } finally {
    await prisma.$disconnect();
  }
}

function migrate() {
  const cli = createRequire(import.meta.url).resolve("prisma/build/index.js");
  const schema = fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url));
  const result = spawnSync(process.execPath, [cli, "migrate", "deploy", "--schema", schema], {
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new ReleaseError("The migrations failed; the previous version stays on.");
  }
}

try {
  await provisionRoles();
  process.stdout.write("Database roles are ready.\n");
  migrate();
} catch (error) {
  // A database error may quote the statement, so only its code goes to the log.
  const message =
    error instanceof ReleaseError
      ? error.message
      : `The database roles could not be prepared (${error?.code ?? error?.name ?? "unknown"}).`;
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
