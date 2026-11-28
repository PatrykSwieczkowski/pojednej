export const TIME_ZONE = "Europe/Warsaw";
export const EPOCH_DATE = "2026-11-01";

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function warsawParts(instant: Date) {
  const values: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(instant)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return values as {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function isIsoDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function warsawDate(instant: Date = new Date()) {
  const { year, month, day } = warsawParts(instant);
  return `${year}-${pad(month)}-${pad(day)}`;
}

function utcDay(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

export function addDays(date: string, days: number) {
  return new Date((utcDay(date) + days) * DAY_MS).toISOString().slice(0, 10);
}

export function puzzleNumber(date: string) {
  return utcDay(date) - utcDay(EPOCH_DATE) + 1;
}

export function dateForNumber(number: number) {
  return addDays(EPOCH_DATE, number - 1);
}

function warsawOffsetMs(instant: Date) {
  const p = warsawParts(instant);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

export function nextWarsawMidnight(instant: Date = new Date()) {
  const tomorrow = addDays(warsawDate(instant), 1);
  const wallMidnight = Date.parse(`${tomorrow}T00:00:00Z`);
  let guess = wallMidnight - warsawOffsetMs(instant);
  guess = wallMidnight - warsawOffsetMs(new Date(guess));
  return new Date(guess);
}

export function msUntilNextPuzzle(instant: Date = new Date()) {
  return Math.max(0, nextWarsawMidnight(instant).getTime() - instant.getTime());
}

export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

const longFormatter = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function formatPolishDate(date: string) {
  return longFormatter.format(new Date(`${date}T00:00:00Z`));
}
