import type { MetadataRoute } from "next";
import { MODES, RELEASED_MODES } from "@/lib/modes";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    ...RELEASED_MODES.map((mode) => ({
      url: `${base}${MODES[mode].path}`,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...RELEASED_MODES.map((mode) => ({
      url: `${base}/archive/${mode}`,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
  ];
}
