import { describe, expect, it } from "vitest";
import { buildHeatmap } from "./heatmap";

describe("buildHeatmap", () => {
  it("lays out a year in Sunday-first weeks ending on the given day", () => {
    const h = buildHeatmap({}, "2026-11-27"); // a Friday
    expect(h.weeks.every((w) => w.length === 7)).toBe(true);
    expect(h.weeks.length).toBeGreaterThanOrEqual(53);
    const last = h.weeks[h.weeks.length - 1];
    expect(last[5]?.date).toBe("2026-11-27");
    expect(last[6]).toBeNull(); // Saturday is in the future
    expect(h.weeks.flat().filter(Boolean)).toHaveLength(365);
  });

  it("counts totals, active days, streaks and levels", () => {
    const h = buildHeatmap({ "2026-11-25": 1, "2026-11-26": 4, "2026-11-27": 2, "2025-01-01": 99 }, "2026-11-27");
    expect(h.total).toBe(7); // the 2025-01-01 entry is outside the year
    expect(h.activeDays).toBe(3);
    expect(h.maxStreak).toBe(3);
    const cells = h.weeks.flat().filter((c) => c && c.count > 0);
    expect(cells.map((c) => c?.level)).toEqual([1, 4, 2]);
  });
});
