import { describe, expect, it } from "vitest";
import { profileDetailsSchema, selfReportedAcademicsSchema } from "./schemas";

describe("student schemas", () => {
  it("splits and de-duplicates skills", () => {
    const r = profileDetailsSchema.parse({
      displayName: "Asha",
      skills: "Java, SQL , java,SQL,",
      domains: ["tech"],
    });
    expect(r.skills).toEqual(["Java", "SQL", "java"]);
  });

  it("keeps CGPA on a 10-point scale", () => {
    const base = { legalName: "Asha Rao", department: "CSE", graduationDate: "2027-06-30", backlogs: "0" };
    expect(selfReportedAcademicsSchema.safeParse({ ...base, cgpa: "8.4" }).success).toBe(true);
    expect(selfReportedAcademicsSchema.safeParse({ ...base, cgpa: "84" }).success).toBe(false);
  });
});
