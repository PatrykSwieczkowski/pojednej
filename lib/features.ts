export const FEATURES = {
  decadeHint: true,
  celebration: true,
  vibration: true,
  randomArchive: true,
  dailySummary: true,
  arrowKeys: true,
};

export const DECADE_HINT_FROM = 5;

export function decadeHint(year: number) {
  const start = Math.floor(year / 10) * 10;
  return `Podpowiedź: wydane w latach ${start}–${start + 9}`;
}
