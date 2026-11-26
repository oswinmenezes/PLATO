import { describe, expect, it } from "vitest";
import { checkEligibility, type JobCriteria, type VerifiedAcademics } from "./eligibility";

const job: JobCriteria = {
  min_cgpa: 7.5,
  max_backlogs: 0,
  allowed_departments: ["computer science", "Information Science"],
  graduation_years: [2027],
  allowed_colleges: null,
};
const a: VerifiedAcademics = {
  cgpa: 8.2,
  backlogs: 0,
  department: "Computer Science",
  graduation_date: "2027-06-30",
  organization_id: null,
};

describe("checkEligibility (mirrors private.job_eligibility)", () => {
  it("requires verified academics", () => {
    expect(checkEligibility(job, null)).toEqual({
      eligible: false,
      verified: false,
      reasons: ["Your academics are not verified yet."],
    });
  });

  it("passes when every rule passes (department is case-insensitive)", () => {
    expect(checkEligibility(job, a)).toEqual({ eligible: true, verified: true, reasons: [] });
  });

  it("explains every missed rule with the same text as the database", () => {
    const r = checkEligibility(
      { ...job, allowed_colleges: ["c1"] },
      { ...a, cgpa: 7.2, backlogs: 2, department: "Mechanical", graduation_date: "2026-05-01" },
    );
    expect(r.reasons).toEqual([
      "CGPA 7.20, needs 7.50",
      "2 active backlog(s), allows at most 0",
      "Department Mechanical is not in: computer science, Information Science",
      "Graduating 2026, open to 2027",
      "Open only to selected colleges",
    ]);
  });

  it("treats empty or null lists as no restriction", () => {
    const open: JobCriteria = { min_cgpa: null, max_backlogs: null, allowed_departments: [], graduation_years: null, allowed_colleges: [] };
    expect(checkEligibility(open, { ...a, cgpa: 4, backlogs: 9 }).eligible).toBe(true);
  });
});
