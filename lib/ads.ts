export type AdOutcome = "viewed" | "dismissed" | "unavailable";

type AdBreak = (options: Record<string, unknown>) => void;

declare global {
  interface Window {
    adBreak?: AdBreak;
  }
}

export const AD_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
export const PLACEHOLDER_SECONDS = 5;

export const adInitScript = `window.adsbygoogle=window.adsbygoogle||[];window.adBreak=window.adConfig=function(o){window.adsbygoogle.push(o)};window.adConfig({preloadAdBreaks:"on"});`;

export function showRewardedAd(name: string): Promise<AdOutcome> {
  return new Promise((resolve) => {
    const adBreak = typeof window === "undefined" ? undefined : window.adBreak;
    if (!AD_CLIENT || !adBreak) {
      resolve("unavailable");
      return;
    }
    let settled = false;
    const finish = (outcome: AdOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };
    adBreak({
      type: "reward",
      name,
      beforeReward: (showAdFn: () => void) => showAdFn(),
      adViewed: () => finish("viewed"),
      adDismissed: () => finish("dismissed"),
      adBreakDone: () => finish("unavailable"),
    });
  });
}
