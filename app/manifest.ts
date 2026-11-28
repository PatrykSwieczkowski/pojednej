import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "pojednej.com",
    short_name: "pojednej",
    description: "Codzienna gra: zgadnij film po kadrze albo grę po zrzucie ekranu.",
    lang: "pl",
    start_url: "/",
    display: "standalone",
    background_color: "#1c1016",
    theme_color: "#1c1016",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
