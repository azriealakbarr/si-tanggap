import { afterEach, describe, expect, it, vi } from "vitest";

async function builtMode(vercel: string | undefined, configured: string | undefined) {
  vi.resetModules();
  vi.stubEnv("VERCEL", vercel);
  vi.stubEnv("NEXT_PUBLIC_DATA_MODE", configured);
  return (await import("../../../next.config")).default.env?.NEXT_PUBLIC_DATA_MODE;
}

describe("data mode chosen at build time", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("keeps the ledger in the visitor's browser on Vercel, where server copies share no state", async () => {
    expect(await builtMode("1", undefined)).toBe("mock");
  });

  it("uses the persistent server everywhere else", async () => {
    expect(await builtMode(undefined, undefined)).toBe("api");
  });

  it("lets an explicit setting win on Vercel", async () => {
    expect(await builtMode("1", "api")).toBe("api");
  });
});
