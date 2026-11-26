import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { DecisionInput } from "@/lib/schemas/request";
import type { OrgRequestInput } from "./schemas";

type Client = SupabaseClient<Database>;
type OrgRow = Database["public"]["Tables"]["organizations"]["Row"];

export type OrgRequest = Pick<
  OrgRow,
  "id" | "name" | "official_email" | "status" | "rejection_reason" | "created_at" | "updated_at" | "verified_at"
> & {
  registration: { website?: string; university?: string; aishe_code?: string; city?: string; state?: string };
  contact: { name?: string; designation?: string; phone?: string };
};

const COLUMNS =
  "id, name, official_email, status, rejection_reason, created_at, updated_at, verified_at, registration_details, contact_person";

function toRequest(row: Pick<OrgRow, "id" | "name" | "official_email" | "status" | "rejection_reason" | "created_at" | "updated_at" | "verified_at" | "registration_details" | "contact_person">): OrgRequest {
  const { registration_details, contact_person, ...rest } = row;
  return {
    ...rest,
    registration: (registration_details ?? {}) as OrgRequest["registration"],
    contact: (contact_person ?? {}) as OrgRequest["contact"],
  };
}

function toColumns(input: OrgRequestInput) {
  return {
    name: input.name,
    official_email: input.officialEmail,
    registration_details: {
      website: input.website,
      university: input.university,
      aishe_code: input.aisheCode,
      city: input.location.city,
      state: input.location.state,
    } as Json,
    contact_person: input.contact as unknown as Json,
  };
}

/** The signed-in staff member's organization (RLS: own org only). */
export async function getMyOrganization(supabase: Client, userId: string): Promise<OrgRequest | null> {
  const { data: member } = await supabase
    .from("org_members")
    .select("organization_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!member) return null;
  const { data } = await supabase.from("organizations").select(COLUMNS).eq("id", member.organization_id).maybeSingle();
  return data ? toRequest(data) : null;
}

export type SubmitResult = { ok: true } | { ok: false; message: string };

/**
 * Creates the request, or updates it while it is pending/rejected (editing a
 * rejected request resubmits it). The database forces status, makes the
 * creator the first registrar and audit-logs it.
 */
export async function submitOrganizationRequest(
  supabase: Client,
  userId: string,
  input: OrgRequestInput,
): Promise<SubmitResult> {
  const existing = await getMyOrganization(supabase, userId);

  if (!existing) {
    const { error } = await supabase.from("organizations").insert({ ...toColumns(input), created_by: userId });
    return error ? { ok: false, message: "Could not submit the request. Please try again." } : { ok: true };
  }

  if (existing.status !== "pending" && existing.status !== "rejected") {
    return { ok: false, message: "This request can no longer be edited." };
  }
  const { data, error } = await supabase
    .from("organizations")
    .update(toColumns(input))
    .eq("id", existing.id)
    .select("id");
  if (error || !data?.length) {
    return { ok: false, message: "Could not update the request. Only a registrar can edit it." };
  }
  return { ok: true };
}

/** Plato admin queue (RLS: admins with MFA see all). Newest first. */
export async function listOrganizationRequests(supabase: Client): Promise<OrgRequest[]> {
  const { data } = await supabase.from("organizations").select(COLUMNS).order("created_at", { ascending: false });
  return (data ?? []).map(toRequest);
}

/** Approve or reject. The database stamps the reviewer and audit-logs it. */
export async function decideOrganization(supabase: Client, input: DecisionInput): Promise<SubmitResult> {
  const { data, error } = await supabase
    .from("organizations")
    .update({
      status: input.decision,
      rejection_reason: input.decision === "rejected" ? input.reason : null,
    })
    .eq("id", input.id)
    .select("id");
  if (error || !data?.length) return { ok: false, message: "Could not save the decision." };
  return { ok: true };
}
