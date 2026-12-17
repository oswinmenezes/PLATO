import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type {
  ProfileDetailsInput,
  SelfReportedAcademicsInput,
  TargetCompanyInput,
} from "./schemas";

type Client = SupabaseClient;
type Tables = Database["public"]["Tables"];
type AcademicsRow = Tables["student_academics"]["Row"];

export type Result = { ok: true; message?: string } | { ok: false; message: string };

export type Academics = Pick<
  AcademicsRow,
  | "id" | "organization_id" | "legal_name" | "usn" | "department" | "graduation_date"
  | "cgpa" | "backlogs" | "status" | "verified_by_type" | "verified_at"
>;

export type StudentOverview = {
  displayName: string | null;
  details: {
    headline: string | null;
    phone: string | null;
    contactEmail: string | null;
    skills: string[];
    domains: string[];
    links: { github?: string; linkedin?: string; portfolio?: string };
    onboarded: boolean;
    resumePath: string | null;
  };
  targets: { id: string; companyName: string; role: string | null; assessmentType: string | null; targetDate: string | null }[];
  academics: Academics | null;
  /** Active college, if any. */
  college: { id: string; name: string } | null;
  latestDocument: { id: string; docType: string; status: string; rejectionReason: string | null; createdAt: string } | null;
};

async function loadTargets(supabase: Client, userId: string): Promise<StudentOverview["targets"]> {
  const targets = await supabase
    .from("student_target_companies")
    .select("id, company_name, role, assessment_type, target_date")
    .eq("student_id", userId)
    .order("created_at");
  return (targets.data ?? []).map((t) => ({
    id: t.id,
    companyName: t.company_name,
    role: t.role,
    assessmentType: t.assessment_type,
    targetDate: t.target_date,
  }));
}

export async function getLearningProfile(supabase: Client, userId: string) {
  const [details, targets] = await Promise.all([
    supabase.from("student_profiles").select("skills, domain_interests").eq("user_id", userId).maybeSingle(),
    loadTargets(supabase, userId),
  ]);
  return { details: { skills: details.data?.skills ?? [], domains: details.data?.domain_interests ?? [] }, targets };
}

/** Everything the profile page needs for the signed-in student (RLS: own rows). */
export async function getStudentOverview(supabase: Client, userId: string): Promise<StudentOverview> {
  const [profile, details, targets, academics, affiliation, doc] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase
      .from("student_profiles")
      .select("headline, phone, contact_email, skills, domain_interests, links, onboarded_at, resume_path")
      .eq("user_id", userId)
      .maybeSingle(),
    loadTargets(supabase, userId),
    supabase
      .from("student_academics")
      .select("id, organization_id, legal_name, usn, department, graduation_date, cgpa, backlogs, status, verified_by_type, verified_at")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("student_affiliations")
      .select("organization_id, organizations(name)")
      .eq("student_id", userId)
      .eq("status", "active")
      .maybeSingle(),
    supabase
      .from("verification_documents")
      .select("id, doc_type, status, rejection_reason, created_at")
      .eq("student_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const d = details.data;
  const org = affiliation.data?.organizations as { name: string } | { name: string }[] | null | undefined;
  const orgName = Array.isArray(org) ? org[0]?.name : org?.name;

  return {
    displayName: profile.data?.display_name ?? null,
    details: {
      headline: d?.headline ?? null,
      phone: d?.phone ?? null,
      contactEmail: d?.contact_email ?? null,
      skills: d?.skills ?? [],
      domains: d?.domain_interests ?? [],
      links: (d?.links ?? {}) as StudentOverview["details"]["links"],
      onboarded: Boolean(d?.onboarded_at),
      resumePath: d?.resume_path ?? null,
    },
    targets,
    academics: academics.data ?? null,
    college: affiliation.data ? { id: affiliation.data.organization_id, name: orgName ?? "Your college" } : null,
    latestDocument: doc.data
      ? {
          id: doc.data.id,
          docType: doc.data.doc_type,
          status: doc.data.status,
          rejectionReason: doc.data.rejection_reason,
          createdAt: doc.data.created_at,
        }
      : null,
  };
}

export async function isOnboarded(supabase: Client, userId: string): Promise<boolean> {
  const { data, error } = await supabase.from("student_profiles").select("onboarded_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Could not check onboarding status.");
  return Boolean(data?.onboarded_at);
}

function targetRows(userId: string, targets: TargetCompanyInput[]) {
  return targets.map((t) => ({
    student_id: userId,
    company_name: t.companyName,
    role: t.role ?? null,
    assessment_type: t.assessmentType ?? null,
    target_date: t.targetDate ?? null,
  }));
}

export async function updateProfileDetails(supabase: Client, userId: string, input: ProfileDetailsInput): Promise<Result> {
  const [p, s] = await Promise.all([
    supabase.from("profiles").update({ display_name: input.displayName }).eq("id", userId),
    supabase.from("student_profiles").upsert(
      {
        user_id: userId,
        headline: input.headline ?? null,
        phone: input.phone ?? null,
        contact_email: input.contactEmail ?? null,
        skills: input.skills,
        domain_interests: input.domains,
        links: { github: input.github, linkedin: input.linkedin, portfolio: input.portfolio } as Json,
      },
      { onConflict: "user_id" },
    ),
  ]);
  if (p.error || s.error) return { ok: false, message: "Could not save your profile. Please try again." };
  return { ok: true, message: "Profile saved." };
}

export async function addTargetCompany(supabase: Client, userId: string, input: TargetCompanyInput): Promise<Result> {
  const { count } = await supabase
    .from("student_target_companies")
    .select("id", { count: "exact", head: true })
    .eq("student_id", userId);
  if ((count ?? 0) >= 10) return { ok: false, message: "You can track up to 10 target companies." };
  const { error } = await supabase.from("student_target_companies").insert(targetRows(userId, [input]));
  return error ? { ok: false, message: "Could not add the company." } : { ok: true };
}

export async function removeTargetCompany(supabase: Client, userId: string, id: string): Promise<Result> {
  const { error } = await supabase.from("student_target_companies").delete().eq("id", id).eq("student_id", userId);
  return error ? { ok: false, message: "Could not remove the company." } : { ok: true };
}

/** Independent students: create or edit their self-reported record (DB locks it once under review). */
export async function saveSelfReportedAcademics(
  supabase: Client,
  userId: string,
  input: SelfReportedAcademicsInput,
): Promise<Result> {
  const values = {
    legal_name: input.legalName,
    department: input.department,
    graduation_date: input.graduationDate,
    cgpa: input.cgpa,
    backlogs: input.backlogs,
  };
  const { data: existing } = await supabase.from("student_academics").select("id").eq("user_id", userId).maybeSingle();
  const { error } = existing
    ? await supabase.from("student_academics").update(values).eq("id", existing.id).select("id").single()
    : await supabase.from("student_academics").insert({ ...values, status: "self_reported" });
  if (error) return { ok: false, message: "Your academics are locked while under review or once verified." };
  return { ok: true, message: "Academic details saved." };
}

/** One-time college join code. The database does every check in one transaction. */
export async function redeemJoinCode(supabase: Client, code: string): Promise<Result> {
  const { data, error } = await supabase.rpc("redeem_join_code", { p_code: code });
  if (error || !data) return { ok: false, message: "Something went wrong. Please try again." };
  const r = data as { ok: boolean; message: string };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
}

export async function submitVerificationDocument(
  supabase: Client,
  docType: string,
  storagePath: string,
): Promise<Result> {
  const { error } = await supabase.rpc("submit_verification_document", {
    p_doc_type: docType,
    p_storage_path: storagePath,
  });
  if (error) {
    return {
      ok: false,
      message: error.message.includes("academic details first")
        ? "Save your academic details first."
        : "Could not submit the document. Please try again.",
    };
  }
  return { ok: true, message: "Document submitted. A Plato admin will review it." };
}

// ---------------------------------------------------------------------------
// Plato admin: independent-student document queue
// ---------------------------------------------------------------------------

export type DocumentReviewItem = {
  id: string;
  studentName: string | null;
  docType: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  storagePath: string;
  academics: Pick<Academics, "legal_name" | "department" | "graduation_date" | "cgpa" | "backlogs"> | null;
};

export async function listDocumentsForReview(supabase: Client): Promise<DocumentReviewItem[]> {
  const { data: docs } = await supabase
    .from("verification_documents")
    .select("id, student_id, doc_type, status, created_at, reviewed_at, rejection_reason, storage_path")
    .order("created_at", { ascending: false })
    .limit(200);
  if (!docs?.length) return [];

  const ids = [...new Set(docs.map((d) => d.student_id))];
  const [profiles, academics] = await Promise.all([
    supabase.from("profiles").select("id, display_name").in("id", ids),
    supabase
      .from("student_academics")
      .select("user_id, legal_name, department, graduation_date, cgpa, backlogs")
      .in("user_id", ids)
      .is("organization_id", null),
  ]);
  const nameById = new Map((profiles.data ?? []).map((p) => [p.id, p.display_name]));
  const acadById = new Map((academics.data ?? []).map((a) => [a.user_id, a]));

  return docs.map((d) => {
    const a = acadById.get(d.student_id);
    return {
      id: d.id,
      studentName: nameById.get(d.student_id) ?? null,
      docType: d.doc_type,
      status: d.status,
      createdAt: d.created_at,
      reviewedAt: d.reviewed_at,
      rejectionReason: d.rejection_reason,
      storagePath: d.storage_path,
      academics: a
        ? { legal_name: a.legal_name, department: a.department, graduation_date: a.graduation_date, cgpa: a.cgpa, backlogs: a.backlogs }
        : null,
    };
  });
}

/** Short-lived link for an admin to open a private document. */
export async function documentSignedUrl(supabase: Client, storagePath: string): Promise<string | null> {
  const { data } = await supabase.storage.from("verification-docs").createSignedUrl(storagePath, 300);
  return data?.signedUrl ?? null;
}

export async function reviewDocument(
  supabase: Client,
  input: { id: string; decision: "approved" | "rejected"; reason?: string },
): Promise<Result> {
  const { error } = await supabase.rpc("review_verification_document", {
    p_document_id: input.id,
    p_decision: input.decision,
    p_reason: input.reason ?? undefined,
  });
  return error ? { ok: false, message: "Could not save the decision." } : { ok: true };
}

export type DirectoryOrg = { id: string; name: string; city: string | null; state: string | null };

/** Verified organizations a student can say they belong to (names and places only). */
export async function getOrganizationDirectory(supabase: Client): Promise<DirectoryOrg[]> {
  const { data } = await supabase.rpc("organization_directory");
  return (data ?? []).map((o: DirectoryOrg) => ({ id: o.id, name: o.name, city: o.city, state: o.state }));
}

/** Join code for the chosen organization (a code for another org is refused generically). */
export async function redeemJoinCodeFor(supabase: Client, orgId: string, code: string): Promise<Result> {
  const { data, error } = await supabase.rpc("redeem_join_code_for", { p_org: orgId, p_code: code });
  if (error || !data) return { ok: false, message: "Something went wrong. Please try again." };
  const r = data as { ok: boolean; message: string };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
}

/** Onboarding is just the organization question; mark it done. */
export async function markOnboarded(supabase: Client, userId: string): Promise<boolean> {
  const { error } = await supabase
    .from("student_profiles")
    .upsert({ user_id: userId, onboarded_at: new Date().toISOString() }, { onConflict: "user_id" });
  return !error;
}
