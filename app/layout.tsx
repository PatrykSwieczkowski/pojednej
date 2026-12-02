import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Atkinson_Hyperlegible_Next, Big_Shoulders } from "next/font/google";
import { AdScript } from "@/components/AdScript";
import { ConvexClientProvider } from "@/components/ConvexClientProvider";
import { LocaleProvider } from "@/lib/i18n";
import { openGraphBase, siteUrl } from "@/lib/site";
import { settingsScript } from "@/lib/storage";
import "./globals.css";

const marquee = Big_Shoulders({
  variable: "--font-marquee",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
});

const body = Atkinson_Hyperlegible_Next({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "pojednej.com: zgadnij film po jednym kadrze",
    template: "%s | pojednej.com",
  },
  description:
    "Codzienna gra: zgadnij film po kadrze, grę po zrzucie ekranu i piosenkę po tekście. Sześć prób, nowe zagadki o północy.",
  applicationName: "pojednej.com",
  openGraph: openGraphBase,
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#1c1016" },
    { media: "(prefers-color-scheme: light)", color: "#f8e7dc" },
  ],
};

async function RequestLocale({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = (await headers()).get("x-locale") === "en" ? "en" : "pl";
  return <LocaleProvider locale={locale}>{children}</LocaleProvider>;
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl" data-theme="dark" suppressHydrationWarning className={`${marquee.variable} ${body.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: settingsScript }} />
      </head>
      <body>
        <Suspense
          fallback={
            <LocaleProvider locale="pl">
              <ConvexClientProvider>{children}</ConvexClientProvider>
            </LocaleProvider>
          }
        >
          <RequestLocale>
            <ConvexClientProvider>{children}</ConvexClientProvider>
          </RequestLocale>
        </Suspense>
        <AdScript />
      </body>
    </html>
  );
}
