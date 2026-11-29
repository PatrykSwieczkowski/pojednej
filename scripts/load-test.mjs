import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

const MODES = ["movies", "games", "music"];

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : process.argv[index + 1];
}

function warsawDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts;
}

function percentile(values, share) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

const url = option("url", process.env.NEXT_PUBLIC_CONVEX_URL);
const players = Number(option("players", "200"));
const concurrency = Number(option("concurrency", "50"));
const allowRemote = process.argv.includes("--allow-remote");

if (!url) {
  console.error("Podaj adres backendu: --url http://127.0.0.1:3210 albo ustaw NEXT_PUBLIC_CONVEX_URL.");
  process.exit(1);
}
const local = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url);
if (!local && !allowRemote) {
  console.error("Test zapisuje wyniki do bazy. Dla zdalnego wdrożenia dodaj --allow-remote, nigdy na produkcji.");
  process.exit(1);
}

const timings = {};
const failures = {};
let errors = 0;

async function call(client, kind, name, args) {
  const started = performance.now();
  try {
    const ref = makeFunctionReference(name);
    return kind === "query" ? await client.query(ref, args) : await client.mutation(ref, args);
  } catch (error) {
    errors++;
    const key = `${name}: ${String(error?.message ?? error)
      .split(/\r?\n/)[0]
      .slice(0, 120)}`;
    failures[key] = (failures[key] ?? 0) + 1;
    throw error;
  } finally {
    (timings[name] ??= []).push(performance.now() - started);
  }
}

async function play(index) {
  const client = new ConvexHttpClient(url);
  const mode = MODES[index % MODES.length];
  const date = warsawDate();
  const titles = await call(client, "query", "game:titles", { mode });
  const attempts = [];
  for (let revealed = 1; revealed <= 6; revealed++) {
    await call(client, "query", "game:puzzle", { mode, date, revealed });
    const pick = titles[Math.floor(Math.random() * titles.length)];
    const { correct } = await call(client, "query", "game:checkGuess", { mode, date, titleId: pick.id });
    attempts.push(pick.id);
    if (correct) break;
  }
  await call(client, "query", "game:result", { mode, date, attempts });
  await call(client, "mutation", "game:recordPlay", { mode, date, player: crypto.randomUUID(), attempts });
  await call(client, "query", "game:distribution", { mode, date });
}

const started = performance.now();
let next = 0;
await Promise.all(
  Array.from({ length: Math.min(concurrency, players) }, async () => {
    while (next < players) {
      const index = next++;
      await play(index).catch(() => {});
    }
  }),
);
const seconds = (performance.now() - started) / 1000;
const total = Object.values(timings).reduce((sum, list) => sum + list.length, 0);

console.log(`Gracze: ${players}, równolegle: ${concurrency}, czas: ${seconds.toFixed(1)} s`);
console.log(`Wywołania: ${total} (${(total / seconds).toFixed(0)}/s), błędy: ${errors}`);
for (const [name, list] of Object.entries(timings)) {
  console.log(
    `${name.padEnd(18)} p50 ${percentile(list, 0.5).toFixed(0)} ms, p95 ${percentile(list, 0.95).toFixed(0)} ms, max ${Math.max(...list).toFixed(0)} ms`,
  );
}
for (const [key, count] of Object.entries(failures)) console.log(`Błąd x${count}: ${key}`);
