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

export function structuredData(description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "pojednej.com",
    url: siteUrl(),
    inLanguage: "pl-PL",
    description,
    hasPart: [
      { "@type": "Game", name: "Filmy", url: `${siteUrl()}/movies`, description: "Zgadnij film po jednym kadrze" },
      { "@type": "Game", name: "Gry", url: `${siteUrl()}/games`, description: "Zgadnij grę po zrzucie ekranu" },
      { "@type": "Game", name: "Muzyka", url: `${siteUrl()}/music`, description: "Zgadnij piosenkę po tekście" },
    ],
  };
}
