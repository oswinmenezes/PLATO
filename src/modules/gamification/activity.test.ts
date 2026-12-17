import { expect, it } from "vitest";
import { activityByWeekday } from "./activity";

it("counts active UTC dates once per weekday over the same 365 days as the heatmap", () => {
  const counts = activityByWeekday(
    {
      "2025-12-17": 1,
      "2025-12-18": 2,
      "2026-12-13": 4,
      "2026-12-16": 0,
      "2026-12-17": 8,
      "2026-12-18": 1,
    },
    "2026-12-17",
  );
  expect(counts).toEqual([1, 0, 0, 0, 2, 0, 0]);
});
