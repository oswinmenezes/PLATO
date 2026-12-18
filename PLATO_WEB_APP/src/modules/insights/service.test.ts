import { expect, it } from "vitest";
import { buildInsights, scoreBins } from "./service";
import { defaults } from "./skills";

it("does not invent a roster, grades or readiness for empty colleges", () => {
  const report = buildInsights({ students: [], colleges: [], scores: [] });
  expect(report.synthetic).toBe(false);
  expect(report.ranks.bands).toEqual([0, 0, 0]);
  expect(report.accuracy).toBeNull();
  expect(report.readiness.total).toBe(0);
  expect(report.scores).toEqual([]);
});

it("distinguishes unassessed students from zero scores and marks generated practice", () => {
  const report = buildInsights({
    students: [
      { role: null, synthetic: true, assessment: 0, skills: defaults },
      { role: null, synthetic: false, assessment: null, skills: [0, null, null, null, null, null] },
    ],
    colleges: [
      { college: "Other", mine: false, top3: 6, top5: 8, total: 9 },
      { college: "College", mine: true, top3: 1, top5: 2, total: 4 },
    ],
    scores: [60],
  });
  expect(report.synthetic).toBe(true);
  expect(report.readiness).toMatchObject({ ready: 1, total: 1, unassessed: 1 });
  expect(report.accuracy).toBe(0);
  expect(report.skillGaps[0].rows.map((r) => r.student)).toEqual([40, ...defaults.slice(1)]);
  expect(report.ranks.bands).toEqual([1, 2, 4]);
});

it("counts fractional and perfect assessment scores once", () => {
  expect(scoreBins([0, 19.9, 20, 79.99, 80, 100]).map((bin) => bin.count)).toEqual([2, 1, 0, 1, 2]);
});
