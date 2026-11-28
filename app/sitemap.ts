import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/movies`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/games`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/music`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/archive/movies`, changeFrequency: "daily", priority: 0.6 },
    { url: `${base}/archive/games`, changeFrequency: "daily", priority: 0.6 },
    { url: `${base}/archive/music`, changeFrequency: "daily", priority: 0.6 },
  ];
}
