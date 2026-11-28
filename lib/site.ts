export const SITE_NAME = "pojednej.com";

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://pojednej.com").replace(/\/+$/, "");
}

export const openGraphBase = {
  type: "website",
  locale: "pl_PL",
  siteName: SITE_NAME,
} as const;

export const LOGO_DOT = "#F2B33D";
