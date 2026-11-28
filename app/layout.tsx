import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Big_Shoulders } from "next/font/google";
import { ConvexClientProvider } from "@/components/ConvexClientProvider";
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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pojednej.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "pojednej.com: zgadnij film po jednym kadrze",
    template: "%s | pojednej.com",
  },
  description:
    "Codzienna gra: zgadnij film po kadrze albo grę po zrzucie ekranu. Sześć kadrów, sześć prób, nowy seans o północy.",
  applicationName: "pojednej.com",
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "pojednej.com",
    url: "/",
  },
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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl" data-theme="dark" suppressHydrationWarning className={`${marquee.variable} ${body.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: settingsScript }} />
      </head>
      <body>
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
