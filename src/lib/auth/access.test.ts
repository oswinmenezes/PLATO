import { describe, expect, it } from "vitest";
import type { Viewer } from "@/modules/identity/types";
import { decideAccess, homeFor } from "./access";

const base: Viewer = {
  userId: "u1",
  email: "u1@example.com",
  displayName: "U One",
  timezone: "Asia/Kolkata",
  accountType: "student",
  roleConfirmed: true,
  aal: "aal1",
  org: null,
  company: null,
};
const v = (over: Partial<Viewer>): Viewer => ({ ...base, ...over });

describe("decideAccess", () => {
  it("sends signed-out users to login", () => {
    expect(decideAccess(null)).toMatchObject({ allow: false, redirectTo: "/login" });
  });

  it("allows any signed-in user with no requirement", () => {
    expect(decideAccess(v({}))).toEqual({ allow: true });
  });

  it("redirects wrong account type to their own home", () => {
    expect(decideAccess(v({}), { accountTypes: ["company_staff"] })).toMatchObject({
      allow: false,
      redirectTo: "/student",
      reason: "wrong_account_type",
    });
  });

  it("requires MFA (aal2) for platform admins", () => {
    const admin = v({ accountType: "platform_admin" });
    expect(decideAccess(admin, { accountTypes: ["platform_admin"] })).toMatchObject({
      redirectTo: "/mfa",
      reason: "mfa_required",
    });
    expect(
      decideAccess({ ...admin, aal: "aal2" }, { accountTypes: ["platform_admin"] }),
    ).toEqual({ allow: true });
  });

  it("sends org staff without an org to the request form", () => {
    expect(
      decideAccess(v({ accountType: "org_staff" }), { approved: true }),
    ).toMatchObject({ redirectTo: "/request", reason: "no_membership" });
  });

  it.each(["pending", "rejected", "suspended"] as const)(
    "blocks %s orgs and companies",
    (status) => {
      const org = v({ accountType: "org_staff", org: { id: "o", role: "registrar", status } });
      const co = v({ accountType: "company_staff", company: { id: "c", role: "admin", status } });
      for (const viewer of [org, co]) {
        expect(decideAccess(viewer, { approved: true })).toMatchObject({
          redirectTo: "/pending-verification",
          reason: "not_approved",
        });
      }
    },
  );

  it("allows approved org staff", () => {
    const viewer = v({
      accountType: "org_staff",
      org: { id: "o", role: "registrar", status: "approved" },
    });
    expect(decideAccess(viewer, { accountTypes: ["org_staff"], approved: true })).toEqual({
      allow: true,
    });
  });

  it("keeps placement officers out of registrar-only pages", () => {
    const officer = v({
      accountType: "org_staff",
      org: { id: "o", role: "placement_officer", status: "approved" },
    });
    expect(
      decideAccess(officer, { approved: true, orgRoles: ["registrar"] }),
    ).toMatchObject({ redirectTo: "/org", reason: "wrong_role" });
  });

  it("ignores the approval requirement for students", () => {
    expect(decideAccess(v({}), { approved: true })).toEqual({ allow: true });
  });
});

describe("role confirmation", () => {
  it("sends viewers without a chosen role to the role picker", () => {
    expect(decideAccess(v({ roleConfirmed: false }))).toMatchObject({
      redirectTo: "/choose-role",
      reason: "role_unconfirmed",
    });
  });

  it("lets the role picker itself through", () => {
    expect(decideAccess(v({ roleConfirmed: false }), { allowUnconfirmedRole: true })).toEqual({
      allow: true,
    });
  });
});

describe("mfa page", () => {
  it("lets an admin without MFA reach the MFA page", () => {
    expect(decideAccess(v({ accountType: "platform_admin" }), { skipMfa: true })).toEqual({
      allow: true,
    });
  });
});

describe("homeFor", () => {
  it("routes each kind of viewer", () => {
    expect(homeFor(null)).toBe("/login");
    expect(homeFor(v({ roleConfirmed: false }))).toBe("/choose-role");
    expect(homeFor(v({}))).toBe("/student");
    expect(homeFor(v({ accountType: "platform_admin" }))).toBe("/mfa");
    expect(homeFor(v({ accountType: "platform_admin", aal: "aal2" }))).toBe("/admin");
    expect(homeFor(v({ accountType: "org_staff" }))).toBe("/request");
    expect(
      homeFor(v({ accountType: "org_staff", org: { id: "o", role: "registrar", status: "pending" } })),
    ).toBe("/pending-verification");
    expect(
      homeFor(v({ accountType: "org_staff", org: { id: "o", role: "registrar", status: "approved" } })),
    ).toBe("/org");
    expect(
      homeFor(
        v({ accountType: "company_staff", company: { id: "c", role: "admin", status: "rejected" } }),
      ),
    ).toBe("/pending-verification");
  });
});
