import { describe, expect, it } from "vitest";
import { checkForUpdate, compareVersions, formatUpdateNotice, latestVersionUrl } from "../extensions/core/update.ts";

const PKG = "@manflo912/pi-code-harness";
const latestIs = (v: string | null) => async () => v;

describe("compareVersions", () => {
  it("orders by major, minor, patch numerically", () => {
    expect(compareVersions("0.1.10", "0.1.9")).toBeGreaterThan(0);
    expect(compareVersions("1.0.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareVersions("0.1.3", "0.1.3")).toBe(0);
    expect(compareVersions("0.1.3", "0.1.4")).toBeLessThan(0);
  });

  it("ranks a prerelease below its release", () => {
    expect(compareVersions("0.0.0-stage", "0.0.0")).toBeLessThan(0);
    expect(compareVersions("0.1.3", "0.0.0-stage")).toBeGreaterThan(0);
  });
});

describe("checkForUpdate", () => {
  it("returns the newer version when the registry has one", async () => {
    expect(await checkForUpdate({ installed: "0.1.3", env: {}, fetchLatest: latestIs("0.1.4") })).toBe("0.1.4");
  });

  it("returns null when up to date, older, or unknown", async () => {
    expect(await checkForUpdate({ installed: "0.1.4", env: {}, fetchLatest: latestIs("0.1.4") })).toBeNull();
    expect(await checkForUpdate({ installed: "0.2.0", env: {}, fetchLatest: latestIs("0.1.4") })).toBeNull();
    expect(await checkForUpdate({ installed: "0.1.3", env: {}, fetchLatest: latestIs(null) })).toBeNull();
    expect(await checkForUpdate({ installed: "0.1.3", env: {}, fetchLatest: latestIs("not-a-version") })).toBeNull();
  });

  it("never throws when the lookup fails", async () => {
    const failing = async (): Promise<string | null> => {
      throw new Error("network down");
    };
    expect(await checkForUpdate({ installed: "0.1.3", env: {}, fetchLatest: failing })).toBeNull();
  });

  it("skips the lookup in offline mode or when opted out", async () => {
    let calls = 0;
    const counting = async () => {
      calls++;
      return "9.9.9";
    };
    for (const env of [{ PI_OFFLINE: "1" }, { PI_OFFLINE: "true" }, { PI_CODE_HARNESS_NO_UPDATE_CHECK: "1" }]) {
      expect(await checkForUpdate({ installed: "0.1.3", env, fetchLatest: counting })).toBeNull();
    }
    expect(calls).toBe(0);
    expect(await checkForUpdate({ installed: "0.1.3", env: { PI_OFFLINE: "0" }, fetchLatest: counting })).toBe("9.9.9");
  });
});

describe("notice", () => {
  it("names both versions, the review diff and the pinned upgrade command", () => {
    const text = formatUpdateNotice(PKG, "0.1.3", "0.1.4");
    expect(text).toContain("0.1.4 is available (you have 0.1.3)");
    expect(text).toContain(`npm diff --diff=${PKG}@0.1.3 --diff=${PKG}@0.1.4`);
    expect(text).toContain(`pi install npm:${PKG}@0.1.4`);
  });

  it("queries the registry's latest endpoint with an encoded scope", () => {
    expect(latestVersionUrl(PKG)).toBe("https://registry.npmjs.org/@manflo912%2fpi-code-harness/latest");
  });
});
