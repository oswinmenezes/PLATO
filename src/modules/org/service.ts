import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { DecisionInput } from "@/lib/schemas/request";
import type { OrgRequestInput } from "./schemas";

type Client = SupabaseClient<any>;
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

// ---------------------------------------------------------------------------
// Phase 4: roster, join codes, staff
// ---------------------------------------------------------------------------

export type CodeState = "waiting" | "redeemed" | "expired" | "revoked" | "none" | "hidden";

export type RosterEntry = {
  userId: string | null;
  id: string;
  legalName: string;
  usn: string | null;
  email: string | null;
  department: string;
  graduationDate: string;
  cgpa: number;
  backlogs: number;
  status: Database["public"]["Enums"]["academic_status"];
  verifiedAt: string | null;
  linked: boolean;
  codeState: CodeState;
  codeExpiresAt: string | null;
  affiliation: { id: string; status: string } | null;
};

/** The college's records. Code status is visible to registrars only (RLS). */
export async function getRoster(supabase: Client, orgId: string, canSeeCodes: boolean): Promise<RosterEntry[]> {
  const [{ data: recs }, { data: codes }, { data: affs }] = await Promise.all([
    supabase
      .from("student_academics")
      .select("id, user_id, legal_name, usn, email, department, graduation_date, cgpa, backlogs, status, verified_at")
      .eq("organization_id", orgId)
      .order("usn"),
    supabase
      .from("student_join_codes")
      .select("academic_record_id, used_at, revoked_at, expires_at, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false }),
    supabase.from("student_affiliations").select("id, student_id, status, started_at").eq("organization_id", orgId).order("started_at", { ascending: false }),
  ]);
  const latestCode = new Map<string, NonNullable<typeof codes>[number]>();
  for (const c of codes ?? []) if (!latestCode.has(c.academic_record_id)) latestCode.set(c.academic_record_id, c);
  const affBy = new Map<string, { id: string; status: string }>();
  for (const a of affs ?? []) if (!affBy.has(a.student_id)) affBy.set(a.student_id, { id: a.id, status: a.status });
  const now = Date.now();

  return (recs ?? []).map((r) => {
    const c = latestCode.get(r.id);
    let codeState: CodeState = canSeeCodes ? "none" : "hidden";
    if (c) {
      codeState = c.used_at ? "redeemed" : c.revoked_at ? "revoked" : new Date(c.expires_at).getTime() <= now ? "expired" : "waiting";
    } else if (r.user_id) codeState = "redeemed";
    return {
      id: r.id,
      legalName: r.legal_name,
      usn: r.usn,
      email: r.email,
      department: r.department,
      graduationDate: r.graduation_date,
      cgpa: Number(r.cgpa),
      backlogs: r.backlogs,
      status: r.status,
      verifiedAt: r.verified_at,
      userId: r.user_id,
      linked: r.user_id !== null,
      codeState,
      codeExpiresAt: c && !c.used_at && !c.revoked_at ? c.expires_at : null,
      affiliation: r.user_id ? (affBy.get(r.user_id) ?? null) : null,
    };
  });
}

export type ImportResult = {
  row: number;
  usn: string;
  result: "created" | "updated" | "unchanged" | "error";
  error?: string;
  record_id?: string;
  email?: string | null;
  name?: string;
  code?: string;
};

export async function importRoster(
  supabase: Client,
  orgId: string,
  rows: unknown[],
  reason?: string,
): Promise<{ ok: true; results: ImportResult[] } | { ok: false; message: string }> {
  const { data, error } = await supabase.rpc("import_student_roster", {
    p_org: orgId,
    p_rows: rows as Json,
    p_reason: reason ?? undefined,
  });
  if (error || !data) return { ok: false, message: "Import failed. Only registrars of a verified college can import." };
  return { ok: true, results: (data as { results: ImportResult[] }).results };
}

type RpcResult = { ok: boolean; message?: string; code?: string; email?: string | null; name?: string; usn?: string };

export async function regenerateCode(supabase: Client, recordId: string) {
  const { data, error } = await supabase.rpc("regenerate_join_code", { p_record: recordId });
  if (error || !data) return { ok: false, message: "Could not create a new code." } as RpcResult;
  return data as RpcResult;
}

export async function revokeCode(supabase: Client, recordId: string) {
  const { data, error } = await supabase.rpc("revoke_join_code", { p_record: recordId });
  if (error || !data) return { ok: false, message: "Could not revoke the code." } as RpcResult;
  return data as RpcResult;
}

export async function updateRecord(
  supabase: Client,
  input: { id: string; legalName: string; email: string; department: string; graduationDate: string; cgpa: number; backlogs: number; reason?: string },
): Promise<RpcResult> {
  const { data, error } = await supabase.rpc("update_student_record", {
    p_record: input.id,
    p_legal_name: input.legalName,
    p_email: input.email,
    p_department: input.department,
    p_graduation_date: input.graduationDate,
    p_cgpa: input.cgpa,
    p_backlogs: input.backlogs,
    p_reason: input.reason ?? undefined,
  });
  if (error) {
    return {
      ok: false,
      message: error.message.includes("reason is required")
        ? "This student is verified. Give a reason for the change."
        : "Could not save. Check the values.",
    };
  }
  return data as RpcResult;
}

export type HistoryEntry = { action: string; actorType: string; before: Json; after: Json; reason: string | null; at: string };

export async function recordHistory(supabase: Client, recordId: string): Promise<HistoryEntry[]> {
  const { data } = await supabase.rpc("student_record_history", { p_record: recordId });
  return (data ?? []).map((h: any) => ({ action: h.action, actorType: h.actor_type, before: h.before, after: h.after, reason: h.reason, at: h.created_at }));
}

export async function setAffiliationStatus(supabase: Client, affiliationId: string, status: "graduated" | "ended", reason?: string) {
  const { data, error } = await supabase.rpc("set_affiliation_status", {
    p_affiliation: affiliationId,
    p_status: status,
    p_reason: reason ?? undefined,
  });
  if (error || !data) return { ok: false, message: "Could not update." } as RpcResult;
  return data as RpcResult;
}

// Staff -----------------------------------------------------------------------

export type StaffMember = { userId: string; name: string | null; email: string | null; role: "registrar" | "placement_officer"; since: string };
export type PendingInvite = { id: string; email: string; role: string; expiresAt: string; createdAt: string };

export async function getStaff(supabase: Client, orgId: string): Promise<{ members: StaffMember[]; invites: PendingInvite[] }> {
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase.from("org_members").select("user_id, role, created_at").eq("organization_id", orgId).order("created_at"),
    supabase
      .from("org_invites")
      .select("id, email, role, expires_at, created_at")
      .eq("organization_id", orgId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
  ]);
  const ids = (members ?? []).map((m) => m.user_id);
  let names: { id: string; display_name: string | null }[] | null = [];
  let emails: { user_id: string; email: string }[] | null = [];
  if (ids.length) {
    const [nameRes, emailRes] = await Promise.all([
      supabase.from("profiles").select("id, display_name").in("id", ids),
      (supabase as any).rpc("org_staff_emails", { p_org: orgId }),
    ]);
    names = (nameRes.data ?? []) as { id: string; display_name: string | null }[];
    // Best-effort: email RPC may not exist yet in environments without the migration.
    emails = (emailRes as any)?.error ? [] : (((emailRes as any)?.data ?? []) as { user_id: string; email: string }[]);
  }
  const nameBy = new Map((names ?? []).map((n) => [n.id, n.display_name]));
  const emailBy = new Map((emails ?? []).map((e) => [e.user_id, e.email]));
  const now = Date.now();
  return {
    members: (members ?? []).map((m) => ({ userId: m.user_id, name: nameBy.get(m.user_id) ?? null, email: emailBy.get(m.user_id) ?? null, role: m.role, since: m.created_at })),
    invites: (invites ?? [])
      .filter((i) => new Date(i.expires_at).getTime() > now)
      .map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expires_at, createdAt: i.created_at })),
  };
}

export async function createInvite(supabase: Client, orgId: string, email: string, role: "registrar" | "placement_officer") {
  const { data, error } = await supabase.rpc("create_org_invite", { p_org: orgId, p_email: email, p_role: role });
  if (error || !data) return { ok: false, message: "Could not create the invite." } as { ok: boolean; message?: string; token?: string };
  return data as { ok: boolean; message?: string; token?: string };
}

export async function revokeInvite(supabase: Client, inviteId: string) {
  const { error } = await supabase.rpc("revoke_org_invite", { p_invite: inviteId });
  return !error;
}

export async function acceptInvite(supabase: Client, token: string) {
  const { data, error } = await supabase.rpc("accept_org_invite", { p_token: token });
  if (error || !data) return { ok: false, message: "Could not accept the invite." };
  return data as { ok: boolean; message: string };
}

export async function removeMember(supabase: Client, orgId: string, userId: string): Promise<{ ok: boolean; message: string }> {
  const { data, error } = await supabase.from("org_members").delete().eq("organization_id", orgId).eq("user_id", userId).select("user_id");
  if (error) return { ok: false, message: error.message.includes("at least one registrar") ? "A college needs at least one registrar." : "Could not remove." };
  return data?.length ? { ok: true, message: "Removed." } : { ok: false, message: "Could not remove." };
}

export async function changeRole(supabase: Client, orgId: string, userId: string, role: "registrar" | "placement_officer") {
  const { data, error } = await supabase.from("org_members").update({ role }).eq("organization_id", orgId).eq("user_id", userId).select("user_id");
  if (error) return { ok: false, message: error.message.includes("at least one registrar") ? "A college needs at least one registrar." : "Could not change the role." };
  return data?.length ? { ok: true, message: "Role updated." } : { ok: false, message: "Could not change the role." };
}

export type MyInvite = { id: string; organizationName: string; role: "registrar" | "placement_officer"; expiresAt: string };

/** Invites addressed to the signed-in account's email (matched in the database). */
export async function getMyInvites(supabase: Client): Promise<MyInvite[]> {
  const { data } = await supabase.rpc("my_org_invites");
  return (data ?? []).map((i: any) => ({ id: i.id, organizationName: i.organization_name, role: i.role, expiresAt: i.expires_at }));
}

export async function acceptMyInvite(supabase: Client, inviteId: string) {
  const { data, error } = await supabase.rpc("accept_my_org_invite", { p_invite: inviteId });
  if (error || !data) return { ok: false, message: "Could not accept the invite." };
  return data as { ok: boolean; message: string };
}
