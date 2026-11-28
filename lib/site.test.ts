import { afterEach, describe, expect, it, vi } from "vitest";
import { isMode, isPuzzleNumber } from "./modes";
import { openGraphBase, siteUrl } from "./site";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("siteUrl", () => {
  it("falls back to the production address and trims trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteUrl()).toBe("https://pojednej.com");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000//");
    expect(siteUrl()).toBe("http://localhost:3000");
    expect(openGraphBase).toEqual({ type: "website", locale: "pl_PL", siteName: "pojednej.com" });
  });
});

describe("route values", () => {
  it("recognises modes and puzzle numbers", () => {
    expect(isMode("movies")).toBe(true);
    expect(isMode("series")).toBe(false);
    expect(isMode(undefined)).toBe(false);
    expect(isPuzzleNumber("1")).toBe(true);
    expect(isPuzzleNumber("1234567")).toBe(true);
    for (const value of ["0", "07", "-1", "1.5", "abc", "", undefined, "99999999999999999999"]) {
      expect(isPuzzleNumber(value), String(value)).toBe(false);
    }
  });
});
