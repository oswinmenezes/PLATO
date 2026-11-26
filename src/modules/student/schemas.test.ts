import { describe, expect, it } from "vitest";
import { onboardingSchema, profileDetailsSchema, selfReportedAcademicsSchema } from "./schemas";

describe("student schemas", () => {
  it("requires at least one domain and accepts blank optional target fields", () => {
    expect(onboardingSchema.safeParse({ domains: [], targets: [] }).success).toBe(false);
    const ok = onboardingSchema.safeParse({
      domains: ["tech"],
      targets: [{ companyName: "TCS", role: "", assessmentType: "", targetDate: "" }],
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.targets[0]).toEqual({ companyName: "TCS" });
  });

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
