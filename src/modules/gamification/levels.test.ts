import { describe, expect, it } from "vitest";
import { levelForXp, levelProgress, xpForLevel } from "./levels";

describe("levels (mirror public.xp_level)", () => {
  it.each([
    [0, 1],
    [99, 1],
    [100, 2],
    [299, 2],
    [300, 3],
    [1000, 5],
  ])("%i XP is level %i", (xp, level) => {
    expect(levelForXp(xp)).toBe(level);
  });

  it("thresholds and progress", () => {
    expect(xpForLevel(3)).toBe(300);
    expect(levelProgress(200)).toEqual({ level: 2, from: 100, to: 300, ratio: 0.5 });
  });
});
