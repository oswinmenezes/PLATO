import type {
  AccountType,
  CompanyRole,
  OrgRole,
  Viewer,
} from "@/modules/identity/types";
import { AUTH_ROUTES, HOME_BY_ACCOUNT_TYPE } from "./routes";

export interface AccessRequirement {
  /** Allowed account types. Omit to allow any signed-in user. */
  accountTypes?: readonly AccountType[];
  /**
   * Org/company staff must belong to an `approved` org/company.
   * UX only: RLS enforces the same rule in the database.
   */
  approved?: boolean;
  orgRoles?: readonly OrgRole[];
  companyRoles?: readonly CompanyRole[];
}

export type AccessDecision =
  | { allow: true }
  | { allow: false; redirectTo: string; reason: DenyReason };

export type DenyReason =
  | "signed_out"
  | "wrong_account_type"
  | "mfa_required"
  | "no_membership"
  | "not_approved"
  | "wrong_role";

const deny = (redirectTo: string, reason: DenyReason): AccessDecision => ({
  allow: false,
  redirectTo,
  reason,
});

/**
 * Pure decision: may this viewer see a page with this requirement?
 * Kept free of I/O so it can be unit-tested.
 */
export function decideAccess(
  viewer: Viewer | null,
  req: AccessRequirement = {},
): AccessDecision {
  if (!viewer) return deny(AUTH_ROUTES.login, "signed_out");

  const home = HOME_BY_ACCOUNT_TYPE[viewer.accountType];

  if (req.accountTypes && !req.accountTypes.includes(viewer.accountType)) {
    return deny(home, "wrong_account_type");
  }

  // Plato admins must always have completed MFA.
  if (viewer.accountType === "platform_admin" && viewer.aal !== "aal2") {
    return deny(AUTH_ROUTES.mfa, "mfa_required");
  }

  const membership =
    viewer.accountType === "org_staff"
      ? viewer.org
      : viewer.accountType === "company_staff"
        ? viewer.company
        : undefined;

  if (req.approved && membership !== undefined) {
    if (membership === null) {
      return deny(AUTH_ROUTES.submitRequest, "no_membership");
    }
    if (membership.status !== "approved") {
      return deny(AUTH_ROUTES.pendingVerification, "not_approved");
    }
  }

  if (req.orgRoles) {
    if (!viewer.org || !req.orgRoles.includes(viewer.org.role)) {
      return deny(home, "wrong_role");
    }
  }

  if (req.companyRoles) {
    if (!viewer.company || !req.companyRoles.includes(viewer.company.role)) {
      return deny(home, "wrong_role");
    }
  }

  return { allow: true };
}
