import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Mode } from "./search";
import { LOGO_DOT } from "./site";

export const OG_SIZE = { width: 1200, height: 630 };

type Preview = Mode | "all";

const COPY: Record<Preview, { accent: string; glow: string; show: string; headline: string; line: string }> = {
  all: {
    accent: "#ffb547",
    glow: "rgba(255,143,177,0.45)",
    show: "Trzy zagadki",
    headline: "Zgadnij film, grę i piosenkę",
    line: "3 zagadki dziennie, 6 prób w każdej, nowe o północy",
  },
  movies: {
    accent: "#ffb547",
    glow: "rgba(255,181,71,0.55)",
    show: "Seans",
    headline: "Zgadnij film po jednym kadrze",
    line: "6 kadrów, 6 prób, nowy seans o północy",
  },
  cast: {
    accent: "#ffb547",
    glow: "rgba(255,181,71,0.55)",
    show: "Obsada",
    headline: "Zgadnij film po obsadzie",
    line: "8 aktorów, 3 na start, 6 prób, nowe napisy o północy",
  },
  plot: {
    accent: "#ffb547",
    glow: "rgba(255,181,71,0.55)",
    show: "Fabuła",
    headline: "Zgadnij film po fabule",
    line: "6 wskazówek od ogółu do szczegółu, nowa fabuła o północy",
  },
  games: {
    accent: "#4fd6de",
    glow: "rgba(79,214,222,0.5)",
    show: "Sesja",
    headline: "Zgadnij grę po zrzucie ekranu",
    line: "6 zrzutów, 6 prób, nowa sesja o północy",
  },
  music: {
    accent: "#ff8fb1",
    glow: "rgba(255,143,177,0.5)",
    show: "Utwór",
    headline: "Zgadnij piosenkę po tekście",
    line: "6 linijek, 6 prób, nowy utwór o północy",
  },
};

export const OG_ALT: Record<Preview, string> = {
  all: "pojednej.com: codzienna gra, w której zgadujesz film po kadrze, grę po zrzucie ekranu i piosenkę po tekście",
  movies: "pojednej.com: codzienna gra, w której zgadujesz film po jednym kadrze",
  cast: "pojednej.com: codzienna gra, w której zgadujesz film po obsadzie",
  plot: "pojednej.com: codzienna gra, w której zgadujesz film po wskazówkach o fabule",
  games: "pojednej.com: codzienna gra, w której zgadujesz grę wideo po zrzucie ekranu",
  music: "pojednej.com: codzienna gra, w której zgadujesz piosenkę po tekście",
};

async function font(file: string) {
  return readFile(join(process.cwd(), "assets/fonts", file));
}

export async function renderOg(mode: Preview) {
  const copy = COPY[mode];
  const [marquee, brand, regular, bold] = await Promise.all([
    font("BigShoulders-Black.ttf"),
    font("BricolageGrotesque-ExtraBold.ttf"),
    font("AtkinsonHyperlegibleNext-Regular.ttf"),
    font("AtkinsonHyperlegibleNext-Bold.ttf"),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#1c1016",
        padding: 56,
        gap: 48,
        fontFamily: "Atkinson",
        color: "#f4ece4",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 640, gap: 20 }}>
        <div
          style={{
            display: "flex",
            width: 640,
            height: 360,
            borderRadius: 12,
            background: `radial-gradient(circle at 62% 42%, ${copy.glow}, rgba(28,16,22,0) 58%), linear-gradient(135deg, #2b1020, #0e0a0d)`,
            alignItems: "flex-end",
            padding: 28,
          }}
        >
          <div style={{ fontFamily: "Marquee", fontSize: 200, lineHeight: 0.8, color: copy.accent }}>1</div>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              style={{
                display: "flex",
                width: 96,
                height: 56,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "Marquee",
                fontSize: 34,
                background: n === 1 ? copy.accent : "transparent",
                color: n === 1 ? "#1c1016" : "#d7b8b0",
                border: n === 1 ? "none" : "3px dashed #4a2d36",
              }}
            >
              {n}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 20 }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 84, lineHeight: 1, letterSpacing: -4.2 }}>
          pojednej
          <span style={{ color: LOGO_DOT }}>.</span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            background: "#f2c6b0",
            color: "#2a1418",
            borderRadius: 16,
            padding: "26px 32px 26px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 22 }}>
            {Array.from({ length: 22 }, (_, index) => (
              <div
                key={index}
                style={{ display: "flex", width: 7, height: 7, borderRadius: 4, background: "#1c1016" }}
              />
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 38, fontWeight: 700, lineHeight: 1.15 }}>{copy.headline}</div>
          <div style={{ display: "flex", marginTop: 16, fontSize: 26, color: "#6b3a34", lineHeight: 1.3 }}>
            {copy.line}
          </div>
          <div style={{ display: "flex", marginTop: "auto", fontFamily: "Marquee", fontSize: 40, color: "#6b3a34" }}>
            {copy.show} codziennie
          </div>
        </div>
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: "Marquee", data: marquee, weight: 900, style: "normal" },
        { name: "Bricolage", data: brand, weight: 800, style: "normal" },
        { name: "Atkinson", data: regular, weight: 400, style: "normal" },
        { name: "Atkinson", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
