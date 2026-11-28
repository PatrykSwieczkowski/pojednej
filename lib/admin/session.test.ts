import { describe, expect, it } from "vitest";
import { createSessionToken, sameText, SESSION_TTL_SECONDS, verifySessionToken } from "./session";

const SECRET = "test-secret-that-is-long-enough";

describe("admin session tokens", () => {
  it("accepts a fresh token signed with the same secret", async () => {
    const token = await createSessionToken(SECRET, 1_000_000);
    expect(await verifySessionToken(token, SECRET, 1_000_000)).toBe(true);
  });

  it("rejects expired, tampered, foreign and missing tokens", async () => {
    const token = await createSessionToken(SECRET, 1_000_000);
    const [expires, signature] = token.split(".");
    expect(await verifySessionToken(token, SECRET, 1_000_000 + (SESSION_TTL_SECONDS + 1) * 1000)).toBe(false);
    expect(await verifySessionToken(`${Number(expires) + 999}.${signature}`, SECRET, 1_000_000)).toBe(false);
    expect(await verifySessionToken(token, "another-secret-value", 1_000_000)).toBe(false);
    expect(await verifySessionToken(undefined, SECRET)).toBe(false);
    expect(await verifySessionToken(token, undefined)).toBe(false);
    expect(await verifySessionToken("garbage", SECRET)).toBe(false);
    expect(await verifySessionToken("abc.def", SECRET)).toBe(false);
  });

  it("compares text without early exit", () => {
    expect(sameText("abc", "abc")).toBe(true);
    expect(sameText("abc", "abd")).toBe(false);
    expect(sameText("abc", "abcd")).toBe(false);
  });
});
