import { groupOf } from "./modes";
import type { Mode, TitleMode } from "./search";

const PALETTES: Record<TitleMode, [string, string, string][]> = {
  movies: [
    ["#2B1020", "#7A2E3A", "#FFB547"],
    ["#1A1030", "#5B2A6E", "#F08A5D"],
    ["#101A2B", "#2E5A7A", "#F2C6B0"],
    ["#22140C", "#8A4B22", "#FFD08A"],
    ["#0E1C1A", "#2F6B5E", "#E8D27A"],
    ["#1F0F18", "#A23B54", "#FFC9A8"],
  ],
  games: [
    ["#0B1A26", "#1F6F8B", "#4FD6DE"],
    ["#14102A", "#4B3CA6", "#9EE6FF"],
    ["#0F1F14", "#2C8A4E", "#B8F27A"],
    ["#26101E", "#8E2C7A", "#7FE3F0"],
    ["#101626", "#33508F", "#FFD36B"],
    ["#1A1A0C", "#6E7A1F", "#5FF0D2"],
  ],
  music: [
    ["#1E0F0A", "#7A3B1E", "#F2B33D"],
    ["#160F1F", "#5A2E6E", "#F5A3C7"],
    ["#0F1A1A", "#2E6B66", "#F7D488"],
    ["#24100F", "#9C3A2E", "#FFCF99"],
    ["#141414", "#4A4A4A", "#E8C57A"],
    ["#1A0E16", "#83305A", "#FFB3A1"],
  ],
};

function hash(value: string) {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

export function placeholderFrame(mode: Mode, seed: string, index: number) {
  const h = hash(`${seed}:${index}`);
  const palette = PALETTES[groupOf(mode)];
  const [deep, mid, light] = palette[h % palette.length];
  const angle = h % 360;
  const cx = 20 + (h % 60);
  const cy = 25 + ((h >> 8) % 50);
  const zoom = 1 + (6 - index) * 0.35;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
<defs>
<linearGradient id="g" gradientTransform="rotate(${angle} .5 .5)"><stop offset="0" stop-color="${deep}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/></linearGradient>
<radialGradient id="r" cx="${cx}%" cy="${cy}%" r="${45 / zoom}%"><stop offset="0" stop-color="${light}" stop-opacity=".85"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="900" fill="url(#g)"/>
<rect width="1600" height="900" fill="url(#r)"/>
<text x="80" y="820" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="420" fill="${light}" fill-opacity=".9">${index}</text>
<text x="1520" y="96" text-anchor="end" font-family="Arial, sans-serif" font-size="40" fill="#FFFFFF" fill-opacity=".8">Przykładowy kadr ${index} z 6</text>
</svg>`;
}

export function placeholderPoster(mode: Mode, seed: string, title: string, year: number) {
  const h = hash(seed);
  const palette = PALETTES[groupOf(mode)];
  const [deep, mid, light] = palette[h % palette.length];
  const safeTitle = title.replace(/[<>&"]/g, "");
  const titleSize = Math.min(56, Math.floor(1000 / Math.max(1, safeTitle.length)));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
<defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs>
<rect width="600" height="900" fill="url(#p)"/>
<circle cx="300" cy="330" r="190" fill="${light}" fill-opacity=".85"/>
<text x="300" y="700" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="${titleSize}" fill="#FFFFFF">${safeTitle}</text>
<text x="300" y="770" text-anchor="middle" font-family="Arial, sans-serif" font-size="36" fill="#FFFFFF" fill-opacity=".8">${year}</text>
<text x="300" y="860" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#FFFFFF" fill-opacity=".7">${mode === "music" ? "Przykładowa okładka" : "Przykładowy plakat"}</text>
</svg>`;
}
