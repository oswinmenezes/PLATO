import { expect, it } from "vitest";
import { samplePortfolio, sampleStudents } from "./sample-portfolio";

it.each(sampleStudents)("keeps $name's sample accounts consistent and read-only", (student) => {
  const card = samplePortfolio("2026-12-17", student);
  expect(card.canFollow).toBe(false);
  const lc = card.leetcode!.stats!;
  const { easy, medium, hard, all } = lc.solved;
  expect(easy + medium + hard).toBe(all);
  expect(Object.keys(lc.calendar!)).toHaveLength(lc.activeDays!);
  const gh = card.github!.stats!;
  expect(gh.contributions).toBe(Object.values(gh.calendar!).reduce((sum, count) => sum + count, 0));
  expect(gh.projects!.every((project) => !project.url)).toBe(true);
});
