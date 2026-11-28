import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pojednej.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/games`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/archive/movies`, changeFrequency: "daily", priority: 0.6 },
    { url: `${siteUrl}/archive/games`, changeFrequency: "daily", priority: 0.6 },
  ];
}
