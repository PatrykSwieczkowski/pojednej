export const NAME_MIN = 2;
export const NAME_MAX = 16;
export const LEADERBOARD_SIZE = 10;

const ALLOWED = /^[\p{Script=Latin}\p{N} _.-]+$/u;
const BLOCKED = [
  "kurw",
  "chuj",
  "huj",
  "pierdol",
  "jeban",
  "jebac",
  "jebie",
  "jebn",
  "jebl",
  "pizd",
  "cipk",
  "cipsk",
  "fiut",
  "szmat",
  "dziwk",
  "pedal",
  "nigg",
  "fuck",
  "bitch",
  "admin",
  "pojednej",
];

export function cleanName(value: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return { ok: false, error: `Nick musi mieć od ${NAME_MIN} do ${NAME_MAX} znaków.` };
  }
  if (!ALLOWED.test(name)) return { ok: false, error: "Nick może mieć tylko litery, cyfry, spacje oraz znaki _ . -" };
  const plain = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]/g, "")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s");
  if (BLOCKED.some((word) => plain.includes(word))) return { ok: false, error: "Wybierz inny nick." };
  return { ok: true, name };
}

export function qualifies(score: number, board: { score: number }[]) {
  if (score < 1) return false;
  if (board.length < LEADERBOARD_SIZE) return true;
  return score > Math.min(...board.slice(0, LEADERBOARD_SIZE).map((row) => row.score));
}
