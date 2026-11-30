import { describe, expect, it } from "vitest";
import { LEADERBOARD_SIZE, cleanName, qualifies } from "./duelName";

describe("cleanName", () => {
  it("accepts Polish letters, digits and simple marks", () => {
    expect(cleanName("  Kinoman   Łódź_1  ")).toEqual({ ok: true, name: "Kinoman Łódź_1" });
    expect(cleanName("a.b-c")).toEqual({ ok: true, name: "a.b-c" });
  });

  it("rejects names that are too short, too long or use odd characters", () => {
    expect(cleanName("a")).toMatchObject({ ok: false, error: expect.stringContaining("od 2 do 16") });
    expect(cleanName("x".repeat(17))).toMatchObject({ ok: false });
    expect(cleanName("<script>")).toMatchObject({ ok: false, error: expect.stringContaining("litery") });
  });

  it("blocks swear words, also when disguised", () => {
    expect(cleanName("kurwa")).toEqual({ ok: false, error: "Wybierz inny nick." });
    expect(cleanName("K.U.R.W.4")).toEqual({ ok: false, error: "Wybierz inny nick." });
    expect(cleanName("Pojednej Admin")).toEqual({ ok: false, error: "Wybierz inny nick." });
    expect(cleanName("кurwa")).toMatchObject({ ok: false, error: expect.stringContaining("litery") });
    expect(cleanName("Principal")).toEqual({ ok: true, name: "Principal" });
    expect(cleanName("Jebediah")).toEqual({ ok: true, name: "Jebediah" });
  });
});

describe("qualifies", () => {
  const board = Array.from({ length: LEADERBOARD_SIZE }, (_, index) => ({ score: 20 - index }));

  it("lets any point in while the board has free places", () => {
    expect(qualifies(1, board.slice(0, 3))).toBe(true);
    expect(qualifies(0, [])).toBe(false);
  });

  it("asks for more than the last place once the board is full", () => {
    expect(qualifies(11, board)).toBe(false);
    expect(qualifies(12, board)).toBe(true);
  });
});
