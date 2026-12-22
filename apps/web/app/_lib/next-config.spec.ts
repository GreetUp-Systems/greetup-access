import type { NextConfig } from "next";

const originalEnvironment = process.env;

// next.config.ts reads the environment when it loads.
async function loadConfig(environment: Record<string, string>): Promise<NextConfig> {
  jest.resetModules();
  process.env = { ...originalEnvironment, ...environment };
  return ((await import("../../next.config")) as { default: NextConfig }).default;
}

describe("next.config (SPEC-013)", () => {
  afterEach(() => {
    process.env = originalEnvironment;
  });

  it("keeps Staging out of the search engines, on every route", async () => {
    const config = await loadConfig({ APP_ENV: "staging" });
    expect(await config.headers?.()).toEqual([
      { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ]);
  });

  it.each(["", "development", "test", "production"])(
    "adds no such header with APP_ENV=%s",
    async (APP_ENV) => {
      expect((await loadConfig({ APP_ENV })).headers).toBeUndefined();
    },
  );

  it.each(["staging", "production"])("refuses the test session in %s", async (APP_ENV) => {
    await expect(loadConfig({ APP_ENV, NEXT_PUBLIC_E2E_SESSION: "1" })).rejects.toThrow(
      "NEXT_PUBLIC_E2E_SESSION",
    );
    await expect(loadConfig({ APP_ENV, NEXT_PUBLIC_E2E_SESSION: "" })).resolves.toBeDefined();
  });

  it("allows the test session in the end-to-end build, which leaves APP_ENV out", async () => {
    await expect(loadConfig({ APP_ENV: "", NEXT_PUBLIC_E2E_SESSION: "1" })).resolves.toBeDefined();
  });

  it("builds the standalone server only for the image", async () => {
    expect((await loadConfig({ STANDALONE_BUILD: "" })).output).toBeUndefined();
    expect((await loadConfig({ STANDALONE_BUILD: "1" })).output).toBe("standalone");
  });
});
