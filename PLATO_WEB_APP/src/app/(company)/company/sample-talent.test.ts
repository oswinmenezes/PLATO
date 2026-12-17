import { expect, it } from "vitest";
import { resolveTalent, sampleTalent } from "./sample-talent";
import { colleges, counts, defaults, evaluate, roles } from "./talent";

it("uses fictional records only when the live pool is unavailable or empty", () => {
  expect(resolveTalent(null).preview).toBe(true);
  expect(resolveTalent({ students: [], targets: null }).preview).toBe(true);
  const live = { students: [sampleTalent().students[0]], targets: defaults };
  expect(resolveTalent(live)).toEqual({ data: live, preview: false });
});
it("keeps all eight campuses visible for each sample role", () => {
  const rows = sampleTalent().students.map((s) => evaluate(s, defaults));
  expect(new Set(rows.map((s) => s.name)).size).toBe(rows.length);
  for (const [role] of roles) {
    const selected = rows.filter((s) => s.role === role);
    expect(colleges(selected)).toHaveLength(8);
    expect(counts(selected).every((n) => n > 0)).toBe(true);
  }
});
