import Script from "next/script";
import { AD_CLIENT, adInitScript } from "@/lib/ads";

export function AdScript() {
  if (!AD_CLIENT) return null;
  return (
    <>
      <Script
        id="adsense"
        strategy="afterInteractive"
        crossOrigin="anonymous"
        data-adbreak-test={process.env.NODE_ENV === "production" ? undefined : "on"}
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`}
      />
      <Script id="adsense-init" strategy="afterInteractive">
        {adInitScript}
      </Script>
    </>
  );
}
