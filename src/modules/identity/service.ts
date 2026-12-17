import "server-only";
import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Aal,
  AccountType,
  ApprovalStatus,
  CompanyRole,
  OrgRole,
  Viewer,
} from "./types";

type Client = SupabaseClient;

/** Platform-wide user count for the admin overview (RLS: admins see every profile). */
export async function countUsers(supabase: Client): Promise<number | null> {
  const { count, error } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true });
  return error ? null : (count ?? 0);
}

/** PostgREST embeds may type a to-one relation as an array; normalize it. */
function one<T>(rel: unknown): T {
  return (Array.isArray(rel) ? rel[0] : rel) as T;
}

/**
 * Loads who the signed-in user is and what they belong to.
 * Runs with the user's own client, so RLS limits it to their own rows.
 * Returns null if signed out or the profile row is missing.
 *
 * Tables come from the Phase 1 migration: profiles, org_members(+organizations),
 * company_members(+companies).
 */
export async function getViewer(supabase: Client): Promise<Viewer | null> {
  const { data: claimsData, error } = await supabase.auth.getClaims();
  if (isAuthRetryableFetchError(error)) throw new Error("Could not check the session.");
  if (error || !claimsData?.claims?.sub) return null;

  const userId = claimsData.claims.sub;
  const aal: Aal = claimsData.claims.aal === "aal2" ? "aal2" : "aal1";

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("account_type, display_name, role_confirmed_at, timezone")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw new Error("Could not load the account.");
  if (!profile) return null;

  const accountType = profile.account_type as AccountType;
  let org: Viewer["org"] = null;
  let company: Viewer["company"] = null;

  if (accountType === "org_staff") {
    const { data } = await supabase
      .from("org_members")
      .select("organization_id, role, organizations(status)")
      .eq("user_id", userId)
      .maybeSingle();
    if (data) {
      org = {
        id: data.organization_id,
        role: data.role as OrgRole,
        status: one<{ status: ApprovalStatus }>(data.organizations).status,
      };
    }
  }

  if (accountType === "company_staff") {
    const { data } = await supabase
      .from("company_members")
      .select("company_id, role, companies(status)")
      .eq("user_id", userId)
      .maybeSingle();
    if (data) {
      company = {
        id: data.company_id,
        role: data.role as CompanyRole,
        status: one<{ status: ApprovalStatus }>(data.companies).status,
      };
    }
  }

  return {
    userId,
    email: typeof claimsData.claims.email === "string" ? claimsData.claims.email : null,
    displayName: profile.display_name,
    timezone: profile.timezone,
    accountType,
    roleConfirmed: profile.role_confirmed_at !== null,
    aal,
    org,
    company,
  };
}
