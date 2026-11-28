import { describe, expect, it } from "vitest";
import { decadeHint } from "./features";

describe("decadeHint", () => {
  it("names the decade of the release year", () => {
    expect(decadeHint(1999)).toBe("Podpowiedź: wydane w latach 1990–1999");
    expect(decadeHint(2020)).toBe("Podpowiedź: wydane w latach 2020–2029");
  });
});
