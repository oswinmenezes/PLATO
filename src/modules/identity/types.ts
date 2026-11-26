/** Mirrors the enums planned for the Phase 1 migration (PLAN.md section 1/3). */
export const ACCOUNT_TYPES = [
  "student",
  "org_staff",
  "company_staff",
  "platform_admin",
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const APPROVAL_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "suspended",
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export type OrgRole = "registrar" | "placement_officer";
export type CompanyRole = "admin" | "recruiter";

/** Authenticator assurance level from the JWT (`aal2` = MFA completed). */
export type Aal = "aal1" | "aal2";

export interface Viewer {
  userId: string;
  email: string | null;
  displayName: string | null;
  /** IANA timezone for showing and entering times (default Asia/Kolkata). */
  timezone: string;
  accountType: AccountType;
  /** False for OAuth signups that have not picked a role yet. */
  roleConfirmed: boolean;
  aal: Aal;
  /** Set for org_staff once they belong to an organization. */
  org: { id: string; role: OrgRole; status: ApprovalStatus } | null;
  /** Set for company_staff once they belong to a company. */
  company: { id: string; role: CompanyRole; status: ApprovalStatus } | null;
}
