import { afterEach, describe, expect, it, vi } from "vitest";

async function load(client: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", client);
  return await import("./ads");
}

afterEach(() => {
  vi.unstubAllEnvs();
  delete window.adBreak;
});

describe("showRewardedAd", () => {
  it("reports no ad when the ad network is not configured", async () => {
    const { showRewardedAd } = await load("");
    window.adBreak = vi.fn();
    expect(await showRewardedAd("hint")).toBe("unavailable");
    expect(window.adBreak).not.toHaveBeenCalled();
  });

  it("reports no ad when the ad script did not load", async () => {
    const { showRewardedAd } = await load("ca-pub-123");
    expect(await showRewardedAd("hint")).toBe("unavailable");
  });

  it("shows a rewarded ad and resolves once with the first outcome", async () => {
    const { showRewardedAd } = await load("ca-pub-123");
    window.adBreak = vi.fn((options: Record<string, unknown>) => {
      const show = vi.fn();
      (options.beforeReward as (fn: () => void) => void)(show);
      expect(show).toHaveBeenCalled();
      (options.adViewed as () => void)();
      (options.adBreakDone as () => void)();
    });
    expect(await showRewardedAd("hint")).toBe("viewed");
    expect(window.adBreak).toHaveBeenCalledWith(expect.objectContaining({ type: "reward", name: "hint" }));
  });

  it("reports a skipped ad", async () => {
    const { showRewardedAd } = await load("ca-pub-123");
    window.adBreak = (options) => (options.adDismissed as () => void)();
    expect(await showRewardedAd("hint")).toBe("dismissed");
  });
});
