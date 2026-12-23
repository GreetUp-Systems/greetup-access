import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import { check, create, HostedEnvError } from "./hosted-env.mjs";

const repository = fileURLToPath(new URL("..", import.meta.url));
const script = fileURLToPath(new URL("./hosted-env.mjs", import.meta.url));

let root;
let directory;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "access-hosted-env-"));
  directory = join(root, "secrets");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const read = (file) => parseEnv(readFileSync(join(directory, file), "utf8"));

function fill(file, values) {
  const path = join(directory, file);
  let content = readFileSync(path, "utf8");
  for (const [name, value] of Object.entries(values)) {
    content = content.replace(new RegExp(`^${name}=.*$`, "m"), () => `${name}=${value}`);
  }
  writeFileSync(path, content);
}

const contract = `C${"A".repeat(55)}`;
const verificationPem = generateKeyPairSync("ec", { namedCurve: "P-256" })
  .publicKey.export({ type: "spki", format: "pem" })
  .trim();
const filled = {
  "api.env": {
    PRIVY_APP_ID: "privy-app",
    PRIVY_APP_SECRET: "filled-by-hand-privy",
    PRIVY_JWT_VERIFICATION_KEY: verificationPem.replaceAll("\n", ""),
    BLINDPAY_API_KEY: "filled-by-hand-blindpay",
    BLINDPAY_INSTANCE_ID: "in_staging",
    BLINDPAY_WEBHOOK_SECRET: "whsec_filledbyhand",
    STELLAR_TICKET_CONTRACT_ID: contract,
    R2_ACCOUNT_ID: "a".repeat(32),
    R2_ACCESS_KEY_ID: "filled-by-hand-r2",
    R2_SECRET_ACCESS_KEY: "filled-by-hand-r2-credential",
    R2_BUCKET: "access-staging-covers",
    R2_PUBLIC_BASE_URL: "https://covers.example.com",
  },
  "workers.env": { STELLAR_TICKET_CONTRACT_ID: contract, RESEND_API_KEY: "re_filledbyhand" },
  "web.env": { NEXT_PUBLIC_PRIVY_APP_ID: "privy-app" },
};
const fillAll = () => Object.entries(filled).forEach(([file, values]) => fill(file, values));

describe("env:hosted create", () => {
  it("creates files that only the owner reads, with the internal secrets in place", () => {
    const created = create(directory);

    assert.equal(statSync(directory).mode & 0o777, 0o700);
    for (const file of ["api.env", "workers.env", "web.env"]) {
      assert.equal(statSync(join(directory, file)).mode & 0o777, 0o600);
    }
    const api = read("api.env");
    const passwords = ["DATABASE_URL", "DATABASE_URL_BLINDPAY_WEBHOOK", "DATABASE_URL_WORKER"].map(
      (name) => /:([\w-]{43})@/.exec(api[name])?.[1],
    );
    assert.equal(new Set([...passwords, api.TICKET_QR_SECRET]).size, 4);
    assert.match(api.TICKET_QR_SECRET, /^[\w-]{43}$/);
    assert.equal(api.STELLAR_SPONSOR_PUBLIC_KEY, created.sponsorPublicKey);
    assert.equal(api.STELLAR_SPONSOR_SECRET_KEY, read("workers.env").STELLAR_SPONSOR_SECRET_KEY);
    // Lists what is left to fill in, without the optional fee.
    assert.deepEqual(
      created.toFill,
      Object.fromEntries(
        Object.entries(filled).map(([file, values]) => [file, Object.keys(values)]),
      ),
    );
  });

  it("refuses the repository, also through a link", () => {
    assert.throws(() => create(repository), HostedEnvError);
    assert.throws(() => create(join(repository, "secrets", "staging")), /fora do repositório/);
    symlinkSync(repository, join(root, "link"));
    assert.throws(() => create(join(root, "link", "secrets")), /fora do repositório/);
  });

  it("never overwrites a file", () => {
    create(directory);
    const before = readFileSync(join(directory, "api.env"), "utf8");
    assert.throws(() => create(directory), /Nada foi alterado/);
    assert.equal(readFileSync(join(directory, "api.env"), "utf8"), before);
  });
});

describe("env:hosted check", () => {
  it("names what is still empty", () => {
    create(directory);
    const problems = check(directory);

    for (const [file, values] of Object.entries(filled)) {
      for (const name of Object.keys(values)) {
        assert.ok(problems.includes(`${file}: ${name} vazia`), `${file}: ${name}`);
      }
    }
    assert.ok(!problems.some((problem) => problem.includes("BLINDPAY_PARTNER_FEE_ID")));
  });

  it("accepts the files once they are filled in", () => {
    create(directory);
    fillAll();
    assert.deepEqual(check(directory), []);
  });

  it("names an invalid value, an unknown reference and values that differ between files", () => {
    create(directory);
    fillAll();
    fill("api.env", {
      BLINDPAY_WEBHOOK_SECRET: "wrong",
      REDIS_URL: "${{Cache.REDIS_URL}}",
      APP_ENV: "production",
      PRIVY_APP_ID: "another-app",
    });
    fill("workers.env", { STELLAR_TICKET_CONTRACT_ID: `C${"B".repeat(55)}` });
    const problems = check(directory);

    for (const expected of [
      "api.env: BLINDPAY_WEBHOOK_SECRET inválida",
      "api.env: REDIS_URL inválida",
      "api.env: APP_ENV precisa ser staging",
      "STELLAR_TICKET_CONTRACT_ID diferente entre api.env e workers.env",
      "NEXT_PUBLIC_PRIVY_APP_ID (web.env) diferente de PRIVY_APP_ID (api.env)",
    ]) {
      assert.ok(problems.includes(expected), expected);
    }
  });

  it("refuses the Privy key in several lines, incomplete or that is not a key", () => {
    const invalid = (problems) =>
      problems.some((problem) =>
        problem.startsWith("api.env: PRIVY_JWT_VERIFICATION_KEY inválida"),
      );

    create(directory);
    fillAll();
    fill("api.env", { PRIVY_JWT_VERIFICATION_KEY: verificationPem });
    const problems = check(directory);
    assert.ok(invalid(problems));
    // The base64 line ends in "=", like a variable, so both of the remaining lines are named.
    assert.ok(
      problems.filter((problem) => problem.includes("fora do formato NOME=valor")).length > 1,
    );

    for (const value of [
      "-----BEGIN PUBLIC KEY-----",
      "-----BEGIN PUBLIC KEY-----AAAA-----END PUBLIC KEY-----",
    ]) {
      const other = join(root, `case-${value.length}`);
      create(other);
      const path = join(other, "api.env");
      writeFileSync(
        path,
        readFileSync(path, "utf8").replace(
          /^PRIVY_JWT_VERIFICATION_KEY=.*$/m,
          `PRIVY_JWT_VERIFICATION_KEY=${value}`,
        ),
      );
      assert.ok(invalid(check(other)), value);
    }
  });

  it("refuses the end-to-end test session and a file others can read", () => {
    create(directory);
    fillAll();
    writeFileSync(join(directory, "web.env"), "NEXT_PUBLIC_E2E_SESSION=1\n", { flag: "a" });
    chmodSync(join(directory, "workers.env"), 0o644);
    const problems = check(directory);

    assert.ok(problems.includes("web.env: NEXT_PUBLIC_E2E_SESSION inválida"));
    assert.ok(problems.some((problem) => problem.startsWith("workers.env: outras pessoas")));
  });
});

describe("env:hosted command", () => {
  const run = (...args) => {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  };

  it("never prints a secret, when creating, when something is wrong or when all is well", () => {
    const outputs = [run("create", "staging", "--dir", directory)];
    outputs.push(run("check", "staging", "--dir", directory));
    fillAll();
    outputs.push(run("check", "staging", "--dir", directory));
    fill("api.env", { BLINDPAY_API_KEY: "", R2_BUCKET: "Invalid_Bucket_Value" });
    outputs.push(run("check", "staging", "--dir", directory));

    assert.deepEqual(
      outputs.map(({ status }) => status),
      [0, 1, 0, 1],
    );
    const printed = outputs.map(({ output }) => output).join("\n");
    const api = read("api.env");
    const secrets = [
      ...["DATABASE_URL", "DATABASE_URL_BLINDPAY_WEBHOOK", "DATABASE_URL_WORKER"].map(
        (name) => /:([\w-]{43})@/.exec(api[name])[1],
      ),
      api.TICKET_QR_SECRET,
      api.STELLAR_SPONSOR_SECRET_KEY,
      "filled-by-hand",
      "filledbyhand",
      "Invalid_Bucket_Value",
    ];
    for (const value of secrets) {
      assert.ok(!printed.includes(value));
    }
    assert.ok(printed.includes(api.STELLAR_SPONSOR_PUBLIC_KEY));
  });

  it("only knows Staging", () => {
    const result = run("create", "production", "--dir", directory);
    assert.equal(result.status, 1);
    assert.match(result.output, /Uso:/);
  });
});
