import { afterEach, describe, expect, it, vi } from "vitest";

const child = vi.hoisted(() => ({ execSync: vi.fn() }));
vi.mock("node:child_process", () => child);

import globalSetup, { seedDecision } from "./global-setup";

afterEach(() => {
  vi.unstubAllEnvs();
  child.execSync.mockReset();
});

describe("e2e seeding", () => {
  it("seeds only local and development deployments", () => {
    expect(seedDecision({ CONVEX_DEPLOYMENT: "anonymous:anonymous-agent" }).seed).toBe(true);
    expect(seedDecision({ CONVEX_DEPLOYMENT: "local:pojednej" }).seed).toBe(true);
    expect(seedDecision({ CONVEX_DEPLOYMENT: "dev:happy-otter-123" }).seed).toBe(true);
    expect(() => seedDecision({ CONVEX_DEPLOYMENT: "prod:happy-otter-123" })).toThrow("nie jest lokalnym");
    expect(() => seedDecision({})).toThrow("nie jest lokalnym");
  });

  it("never seeds with a deploy key or against a remote site", () => {
    expect(() => seedDecision({ CONVEX_DEPLOYMENT: "dev:x", CONVEX_DEPLOY_KEY: "prod:key" })).toThrow(
      "CONVEX_DEPLOY_KEY",
    );
    expect(seedDecision({ E2E_BASE_URL: "https://preview.example", CONVEX_DEPLOY_KEY: "prod:key" })).toEqual({
      seed: false,
      reason: expect.stringContaining("E2E_BASE_URL"),
    });
  });

  it("runs the seed and explains failures", () => {
    vi.stubEnv("E2E_BASE_URL", "");
    vi.stubEnv("CONVEX_DEPLOY_KEY", "");
    vi.stubEnv("CONVEX_DEPLOYMENT", "anonymous:anonymous-agent");
    globalSetup();
    expect(child.execSync).toHaveBeenCalledWith("npx convex run seed:run", expect.objectContaining({ stdio: "pipe" }));
    child.execSync.mockImplementation(() => {
      throw Object.assign(new Error("exit 1"), { stderr: "Could not connect to local backend" });
    });
    expect(() => globalSetup()).toThrow(/npx convex dev[\s\S]*Could not connect to local backend/);
  });

  it("skips seeding for a remote site", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubEnv("E2E_BASE_URL", "https://preview.example");
    globalSetup();
    expect(child.execSync).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("seed pominięty"));
    log.mockRestore();
  });
});
