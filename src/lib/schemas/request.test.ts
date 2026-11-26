import { describe, expect, it } from "vitest";
import { decisionSchema, formDataToNested, optionalUrl } from "./request";

describe("request schemas", () => {
  it("nests dotted form keys and drops action keys", () => {
    const fd = new FormData();
    fd.set("name", "X");
    fd.set("contact.name", "Asha");
    fd.set("$ACTION_ID_1", "");
    expect(formDataToNested(fd)).toEqual({ name: "X", contact: { name: "Asha" } });
  });

  it("requires a reason to reject, not to approve", () => {
    const id = "00000000-0000-4000-8000-000000000000";
    expect(decisionSchema.safeParse({ id, decision: "rejected" }).success).toBe(false);
    expect(decisionSchema.safeParse({ id, decision: "rejected", reason: "Missing proof" }).success).toBe(true);
    expect(decisionSchema.safeParse({ id, decision: "approved" }).success).toBe(true);
  });

  it("accepts empty or full URLs only", () => {
    expect(optionalUrl.safeParse("").success).toBe(true);
    expect(optionalUrl.safeParse("https://college.edu").success).toBe(true);
    expect(optionalUrl.safeParse("college").success).toBe(false);
  });
});
