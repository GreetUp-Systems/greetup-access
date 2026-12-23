// Creates and checks the variable files of a hosted environment (SPEC-013 §7):
//   pnpm env:hosted create staging [--dir <folder>]
//   pnpm env:hosted check staging [--dir <folder>]
// The files hold secrets and the repository is public, so they always live outside it. `create`
// generates the internal secrets straight into the files, and `check` validates them with the
// application's own rules. Neither prints a value: only names, and the sponsor's public address.
import { createPublicKey, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";

const repository = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const requireFromApi = createRequire(new URL("../apps/api/package.json", import.meta.url));

export class HostedEnvError extends Error {}

const secret = () => randomBytes(32).toString("base64url");
const web = "https://${{web.RAILWAY_PUBLIC_DOMAIN}}";
const privy = "painel da Privy, app do staging";
const blindPay = "painel da BlindPay, instância do staging";
const cloudflare = "painel da Cloudflare, bucket do staging";

/** A file is a list of variables: a fixed value, or where the empty one comes from. */
function templates(example, generated) {
  const fixed = (name) => ({ name, value: example[name] });
  const database = (login, password) =>
    `postgresql://${login}:${password}@\${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/\${{Postgres.PGDATABASE}}`;
  const workerDatabase = {
    name: "DATABASE_URL_WORKER",
    value: database("access_worker_login", generated.workerPassword),
  };
  const environment = [
    { name: "NODE_ENV", value: "production" },
    { name: "APP_ENV", value: "staging" },
  ];
  const redis = { name: "REDIS_URL", value: "${{Redis.REDIS_URL}}" };
  const signer = [
    { name: "STELLAR_SPONSOR_PUBLIC_KEY", value: generated.sponsor.publicKey() },
    { name: "STELLAR_SPONSOR_SECRET_KEY", value: generated.sponsor.secret() },
    { name: "STELLAR_TICKET_CONTRACT_ID", from: "contrato publicado para o staging (RB-008)" },
  ];

  return {
    "api.env": [
      ...environment,
      { name: "PORT", value: "3001" },
      fixed("API_PORT"),
      fixed("HEALTH_CHECK_TIMEOUT_MS"),
      { name: "DATABASE_URL", value: database("access_runtime", generated.runtimePassword) },
      { name: "DATABASE_URL_DIRECT", value: "${{Postgres.DATABASE_URL}}" },
      {
        name: "DATABASE_URL_BLINDPAY_WEBHOOK",
        value: database("access_blindpay_webhook_login", generated.webhookPassword),
      },
      workerDatabase,
      redis,
      { name: "API_CORS_ORIGINS", value: web },
      { name: "PRIVY_APP_ID", from: privy },
      { name: "PRIVY_APP_SECRET", from: privy },
      { name: "PRIVY_JWT_VERIFICATION_KEY", from: privy },
      fixed("PRIVY_API_TIMEOUT_MS"),
      { name: "BLINDPAY_API_KEY", from: blindPay },
      { name: "BLINDPAY_INSTANCE_ID", from: blindPay },
      fixed("BLINDPAY_BASE_URL"),
      { name: "BLINDPAY_WEBHOOK_SECRET", from: blindPay },
      fixed("BLINDPAY_API_TIMEOUT_MS"),
      { name: "BLINDPAY_ALLOWED_REDIRECT_ORIGINS", value: web },
      {
        name: "BLINDPAY_PARTNER_FEE_ID",
        from: "opcional: vazia, a taxa do Access fica desligada",
        optional: true,
      },
      fixed("TICKET_MIN_PRICE_CENTS"),
      fixed("PURCHASE_MAX_TOTAL_CENTS"),
      fixed("STELLAR_NETWORK"),
      fixed("STELLAR_RPC_URL"),
      fixed("STELLAR_HORIZON_URL"),
      fixed("STELLAR_ASSET_CODE"),
      fixed("STELLAR_ASSET_ISSUER"),
      fixed("STELLAR_USDC_ASSET_ISSUER"),
      ...signer,
      { name: "TICKET_QR_SECRET", value: generated.qrSecret },
      { name: "R2_ACCOUNT_ID", from: cloudflare },
      { name: "R2_ACCESS_KEY_ID", from: cloudflare },
      { name: "R2_SECRET_ACCESS_KEY", from: cloudflare },
      { name: "R2_BUCKET", from: cloudflare },
      { name: "R2_PUBLIC_BASE_URL", from: cloudflare },
    ],
    "workers.env": [
      ...environment,
      workerDatabase,
      redis,
      fixed("STELLAR_NETWORK"),
      fixed("STELLAR_RPC_URL"),
      ...signer,
      { name: "RESEND_API_KEY", from: "painel do Resend, chave do staging" },
      { name: "EMAIL_FROM", value: "Access <onboarding@resend.dev>" },
      { name: "APP_PUBLIC_URL", value: web },
    ],
    "web.env": [
      { name: "APP_ENV", value: "staging" },
      { name: "PORT", value: "3000" },
      { name: "NEXT_PUBLIC_API_URL", value: "https://${{api.RAILWAY_PUBLIC_DOMAIN}}/api" },
      { name: "NEXT_PUBLIC_PRIVY_APP_ID", from: `${privy} (o mesmo de PRIVY_APP_ID)` },
    ],
  };
}

const files = ["api.env", "workers.env", "web.env"];

function render(variables) {
  const lines = ["# Access · staging. Contém segredos: nunca copie para o repositório.", ""];
  for (const { name, value, from } of variables) {
    if (from !== undefined) {
      lines.push(`# ${from}`);
    }
    lines.push(`${name}=${value ?? ""}`);
  }
  return `${lines.join("\n")}\n`;
}

/** Resolves links and refuses the repository, even through one (T4). */
export function outsideRepository(directory) {
  let existing = resolve(directory);
  const missing = [];
  while (!existsSync(existing)) {
    missing.unshift(basename(existing));
    existing = dirname(existing);
  }
  const target = join(realpathSync(existing), ...missing);
  const fromRepository = relative(repository, target);
  if (!fromRepository.startsWith("..") && !isAbsolute(fromRepository)) {
    throw new HostedEnvError("A pasta dos segredos precisa ficar fora do repositório.");
  }
  return target;
}

export function create(directory) {
  const target = outsideRepository(directory);
  const existing = files.filter((file) => existsSync(join(target, file)));
  if (existing.length > 0) {
    throw new HostedEnvError(`Já existe em ${target}: ${existing.join(", ")}. Nada foi alterado.`);
  }

  const { Keypair } = requireFromApi("@stellar/stellar-sdk");
  const generated = {
    runtimePassword: secret(),
    webhookPassword: secret(),
    workerPassword: secret(),
    qrSecret: secret(),
    sponsor: Keypair.random(),
  };
  const example = parseEnv(readFileSync(join(repository, ".env.example"), "utf8"));
  const contents = templates(example, generated);

  mkdirSync(target, { recursive: true, mode: 0o700 });
  for (const file of files) {
    writeFileSync(join(target, file), render(contents[file]), { flag: "wx", mode: 0o600 });
  }
  return {
    directory: target,
    sponsorPublicKey: generated.sponsor.publicKey(),
    toFill: Object.fromEntries(
      files.map((file) => [
        file,
        contents[file]
          .filter(({ value, optional }) => value === undefined && optional !== true)
          .map(({ name }) => name),
      ]),
    ),
  };
}

// What Railway's references resolve to, in the shape the rules expect.
const references = {
  "Postgres.DATABASE_URL": "postgresql://reference:reference@reference.internal:5432/reference",
  "Postgres.RAILWAY_PRIVATE_DOMAIN": "reference.internal",
  "Postgres.PGDATABASE": "reference",
  "Redis.REDIS_URL": "redis://reference:reference@reference.internal:6379",
  "web.RAILWAY_PUBLIC_DOMAIN": "web.reference.example",
  "api.RAILWAY_PUBLIC_DOMAIN": "api.reference.example",
};

// Railway reads one variable per line, so a value broken into lines loses its end and creates a
// variable out of each remaining line.
function brokenLines(path) {
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .flatMap((line, index) =>
      /^(?:[A-Z][A-Z0-9_]*=.*|\s*#.*|\s*)$/.test(line) ? [] : [index + 1],
    );
}

/** The Privy key as the application reads it: a public key in PEM, in a single line. */
function isVerificationKey(value) {
  const body = /^-----BEGIN PUBLIC KEY-----([A-Za-z0-9+/=]+)-----END PUBLIC KEY-----$/.exec(value);
  if (body === null) {
    return false;
  }
  try {
    createPublicKey({ key: Buffer.from(body[1], "base64"), format: "der", type: "spki" });
    return true;
  } catch {
    return false;
  }
}

function readVariables(path) {
  const variables = parseEnv(readFileSync(path, "utf8"));
  for (const [name, value] of Object.entries(variables)) {
    // An unknown reference stays as it is, and the rules refuse it.
    variables[name] = value.replace(
      /\$\{\{\s*([\w.]+)\s*\}\}/g,
      (reference, key) => references[key] ?? reference,
    );
  }
  return variables;
}

function invalidNames(load, variables) {
  try {
    load(variables);
    return [];
  } catch (error) {
    const names = /^Invalid environment variables: (.+)$/.exec(error.message)?.[1];
    if (names === undefined) {
      throw new HostedEnvError("A validação falhou de um jeito inesperado.");
    }
    return names.split(", ");
  }
}

function loadWeb(variables) {
  const invalid = [];
  if (variables.APP_ENV !== "staging") {
    invalid.push("APP_ENV");
  }
  if (!/^https:\/\/[^/$]+\/api$/.test(variables.NEXT_PUBLIC_API_URL ?? "")) {
    invalid.push("NEXT_PUBLIC_API_URL");
  }
  if (!variables.NEXT_PUBLIC_PRIVY_APP_ID) {
    invalid.push("NEXT_PUBLIC_PRIVY_APP_ID");
  }
  if (variables.NEXT_PUBLIC_E2E_SESSION) {
    invalid.push("NEXT_PUBLIC_E2E_SESSION");
  }
  if (invalid.length > 0) {
    throw new Error(`Invalid environment variables: ${invalid.join(", ")}`);
  }
}

/** The problems found, by name; never with a value. */
export function check(directory) {
  const target = outsideRepository(directory);
  const missing = files.filter((file) => !existsSync(join(target, file)));
  if (missing.length > 0) {
    throw new HostedEnvError(`Falta em ${target}: ${missing.join(", ")}.`);
  }

  const { loadApiConfig, loadWorkerConfig } = requireFromApi("@access/config");
  const loaders = { "api.env": loadApiConfig, "workers.env": loadWorkerConfig, "web.env": loadWeb };
  const problems = [];
  const read = {};
  for (const file of files) {
    const path = join(target, file);
    if (process.platform !== "win32" && (statSync(path).mode & 0o077) !== 0) {
      problems.push(`${file}: outras pessoas deste computador conseguem ler (use chmod 600)`);
    }
    for (const line of brokenLines(path)) {
      problems.push(
        `${file}: linha ${line} fora do formato NOME=valor (valor quebrado em linhas?)`,
      );
    }
    read[file] = readVariables(path);
    for (const name of invalidNames(loaders[file], read[file])) {
      problems.push(`${file}: ${name} ${read[file][name] ? "inválida" : "vazia"}`);
    }
    if (file !== "web.env" && read[file].APP_ENV !== "staging") {
      problems.push(`${file}: APP_ENV precisa ser staging`);
    }
  }

  const { "api.env": api, "workers.env": workers, "web.env": site } = read;
  for (const name of [
    "DATABASE_URL_WORKER",
    "STELLAR_SPONSOR_PUBLIC_KEY",
    "STELLAR_SPONSOR_SECRET_KEY",
    "STELLAR_TICKET_CONTRACT_ID",
  ]) {
    if (api[name] !== workers[name]) {
      problems.push(`${name} diferente entre api.env e workers.env`);
    }
  }
  if (api.PRIVY_JWT_VERIFICATION_KEY && !isVerificationKey(api.PRIVY_JWT_VERIFICATION_KEY)) {
    problems.push(
      "api.env: PRIVY_JWT_VERIFICATION_KEY inválida (cole numa linha só, do BEGIN ao END PUBLIC KEY)",
    );
  }
  if (api.PRIVY_APP_ID !== site.NEXT_PUBLIC_PRIVY_APP_ID) {
    problems.push("NEXT_PUBLIC_PRIVY_APP_ID (web.env) diferente de PRIVY_APP_ID (api.env)");
  }
  if (!sponsorMatches(api)) {
    problems.push("STELLAR_SPONSOR_SECRET_KEY não é a chave de STELLAR_SPONSOR_PUBLIC_KEY");
  }
  return problems;
}

function sponsorMatches(variables) {
  const { Keypair } = requireFromApi("@stellar/stellar-sdk");
  try {
    const sponsor = Keypair.fromSecret(variables.STELLAR_SPONSOR_SECRET_KEY);
    return sponsor.publicKey() === variables.STELLAR_SPONSOR_PUBLIC_KEY;
  } catch {
    return false;
  }
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { dir: { type: "string" } },
  });
  const [command, environment] = positionals;
  if (!["create", "check"].includes(command) || environment !== "staging") {
    throw new HostedEnvError("Uso: pnpm env:hosted create|check staging [--dir <pasta>]");
  }
  const directory = values.dir ?? join(homedir(), "access-staging-secrets");

  if (command === "create") {
    const created = create(directory);
    process.stdout.write(`Arquivos criados em ${created.directory}.\n`);
    process.stdout.write(`Conta patrocinadora (pública): ${created.sponsorPublicKey}\n`);
    for (const [file, names] of Object.entries(created.toFill)) {
      process.stdout.write(`Preencher em ${file}: ${names.join(", ")}\n`);
    }
    return;
  }
  const problems = check(directory);
  if (problems.length > 0) {
    throw new HostedEnvError(`Ainda falta:\n- ${problems.join("\n- ")}`);
  }
  process.stdout.write("Tudo preenchido e válido.\n");
}

if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    main();
  } catch (error) {
    // Only this file's own messages are printed: any other error could quote a value.
    const message = error instanceof HostedEnvError ? error.message : "O comando falhou.";
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  }
}
