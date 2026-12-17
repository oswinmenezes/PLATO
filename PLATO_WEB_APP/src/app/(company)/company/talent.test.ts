import { expect, it } from "vitest";
import { evaluate, defaults, colleges, type Student } from "./talent";

const s: Student = {
  id: "student",
  name: "Student",
  college: "College",
  collegeId: "org",
  role: null,
  rank: 500,
  leetcode: null,
  github: null,
  assessment: 80,
  mock: null,
  skills: defaults,
  badges: ["DSA"],
  saved: false,
};

it("requires four measured skills without treating missing evidence as zero", () => {
  const partial = evaluate({ ...s, skills: [80, 75, 75, null, null, null] }, defaults);
  expect(partial.stage).toBe(3);
  expect(partial.match).toBeNull();
  expect(partial.score).toBe(76.7);
  expect(evaluate({ ...s, skills: [100, 75, 75, 0, null, null] }, defaults).match).toBe(75);
});
it("recalculates readiness when requirements change", () => {
  const candidate = { ...s, skills: Array(6).fill(65) };
  expect(evaluate(candidate, defaults).stage).toBe(1);
  expect(evaluate(candidate, Array(6).fill(100)).stage).toBe(2);
  expect(evaluate(candidate, Array(6).fill(60)).stage).toBe(0);
});
it("suppresses small college groups and uses cumulative XP cutoffs", () => {
  const rows = Array.from({ length: 5 }, (_, i) => evaluate({ ...s, id: String(i) }, defaults));
  expect(colleges(rows.slice(1))).toEqual([]);
  expect(colleges(rows)[0]).toMatchObject({ ready: 5, rate: 100, top: [0, 5, 5] });
});
