import type { AccountType } from "@/modules/identity/types";

/** Central route constants used by the auth guards. Pages arrive in Phase 2+. */
export const AUTH_ROUTES = {
  login: "/login",
  mfa: "/mfa",
  /** Org/company: submit (or resubmit) the verification request form. */
  submitRequest: "/request",
  /** Org/company: request submitted, waiting for Plato admin. */
  pendingVerification: "/pending-verification",
} as const;

export const HOME_BY_ACCOUNT_TYPE: Record<AccountType, string> = {
  student: "/student",
  org_staff: "/org",
  company_staff: "/company",
  platform_admin: "/admin",
};
