import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { zonedLocalToUtc } from "@/lib/time";
import { checkEligibility, type Eligibility, type VerifiedAcademics } from "./eligibility";
import type { JobFormInput } from "./schemas";

type Client = SupabaseClient<Database>;
type JobRow = Database["public"]["Tables"]["jobs"]["Row"];
export type ApplicationStatus = Database["public"]["Enums"]["application_status"];
export type Result = { ok: true; message?: string } | { ok: false; message: string; reasons?: string[] };

const JOB_COLUMNS =
  "id, company_id, title, description, employment_type, location, work_mode, ctc_min_lpa, ctc_max_lpa, assessment_type, min_cgpa, max_backlogs, allowed_departments, graduation_years, allowed_colleges, apply_deadline, status, created_at";

export type Job = Pick<
  JobRow,
  | "id" | "company_id" | "title" | "description" | "employment_type" | "location" | "work_mode"
  | "ctc_min_lpa" | "ctc_max_lpa" | "assessment_type" | "min_cgpa" | "max_backlogs"
  | "allowed_departments" | "graduation_years" | "allowed_colleges" | "apply_deadline" | "status" | "created_at"
> & { companyName: string };

function num(v: number | string | null) {
  return v === null ? null : Number(v);
}

async function withCompanyNames(supabase: Client, rows: Omit<Job, "companyName">[]): Promise<Job[]> {
  const ids = [...new Set(rows.map((r) => r.company_id))];
  const { data } = ids.length
    ? await supabase.from("companies").select("id, name").in("id", ids)
    : { data: [] as { id: string; name: string }[] };
  const names = new Map((data ?? []).map((c) => [c.id, c.name]));
  return rows.map((r) => ({
    ...r,
    min_cgpa: num(r.min_cgpa),
    ctc_min_lpa: num(r.ctc_min_lpa),
    ctc_max_lpa: num(r.ctc_max_lpa),
    companyName: names.get(r.company_id) ?? "Company",
  }));
}

/** The student's verified academics + active college, for the eligibility mirror. */
async function verifiedAcademics(supabase: Client, userId: string): Promise<VerifiedAcademics | null> {
  const [{ data: a }, { data: aff }] = await Promise.all([
    supabase
      .from("student_academics")
      .select("cgpa, backlogs, department, graduation_date")
      .eq("user_id", userId)
      .eq("status", "verified")
      .maybeSingle(),
    supabase.from("student_affiliations").select("organization_id").eq("student_id", userId).eq("status", "active").maybeSingle(),
  ]);
  if (!a) return null;
  return { cgpa: Number(a.cgpa), backlogs: a.backlogs, department: a.department, graduation_date: a.graduation_date, organization_id: aff?.organization_id ?? null };
}

export type StudentJob = Job & {
  eligibility: Eligibility;
  applicationStatus: ApplicationStatus | null;
  /** Open and before the deadline (computed at request time). */
  acceptingApplications: boolean;
};

const accepting = (j: { status: string; apply_deadline: string }) =>
  j.status === "open" && new Date(j.apply_deadline).getTime() > Date.now();

export async function listJobsForStudent(supabase: Client, userId: string): Promise<StudentJob[]> {
  const [{ data: rows }, academics, { data: apps }] = await Promise.all([
    supabase.from("jobs").select(JOB_COLUMNS).neq("status", "draft").order("apply_deadline").limit(300),
    verifiedAcademics(supabase, userId),
    supabase.from("applications").select("job_id, status").eq("student_id", userId),
  ]);
  const jobs = await withCompanyNames(supabase, rows ?? []);
  const statusBy = new Map((apps ?? []).map((a) => [a.job_id, a.status]));
  return jobs.map((j) => ({
    ...j,
    eligibility: checkEligibility(j, academics),
    applicationStatus: statusBy.get(j.id) ?? null,
    acceptingApplications: accepting(j),
  }));
}

export async function getJobForStudent(
  supabase: Client,
  userId: string,
  id: string,
): Promise<(StudentJob & { resumePath: string | null }) | null> {
  const [{ data: row }, { data: elig }, { data: app }, { data: sp }] = await Promise.all([
    supabase.from("jobs").select(JOB_COLUMNS).eq("id", id).neq("status", "draft").maybeSingle(),
    supabase.rpc("my_job_eligibility", { p_job_id: id }),
    supabase.from("applications").select("status").eq("job_id", id).eq("student_id", userId).maybeSingle(),
    supabase.from("student_profiles").select("resume_path").eq("user_id", userId).maybeSingle(),
  ]);
  if (!row) return null;
  const [job] = await withCompanyNames(supabase, [row]);
  return {
    ...job,
    // On the job page the database itself decides (the authority).
    eligibility: (elig as Eligibility | null) ?? { eligible: false, verified: false, reasons: ["Could not check eligibility."] },
    applicationStatus: app?.status ?? null,
    acceptingApplications: accepting(job),
    resumePath: sp?.resume_path ?? null,
  };
}

export async function saveProfileResume(supabase: Client, userId: string, path: string): Promise<Result> {
  if (!path.startsWith(`${userId}/`)) return { ok: false, message: "Invalid file." };
  const { error } = await supabase.from("student_profiles").upsert({ user_id: userId, resume_path: path }, { onConflict: "user_id" });
  return error ? { ok: false, message: "Could not save your resume." } : { ok: true, message: "Resume saved." };
}

export async function applyToJob(
  supabase: Client,
  input: { jobId: string; resumePath: string; coverNote?: string },
): Promise<Result> {
  const { data, error } = await supabase.rpc("apply_to_job", {
    p_job_id: input.jobId,
    p_resume_path: input.resumePath,
    p_cover_note: input.coverNote ?? "",
    p_consent: true,
  });
  if (error || !data) return { ok: false, message: "Something went wrong. Please try again." };
  const r = data as { ok: boolean; message: string; reasons?: string[] };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message, reasons: r.reasons };
}

export type StudentApplication = {
  id: string;
  status: ApplicationStatus;
  scheduledAt: string | null;
  appliedAt: string;
  statusChangedAt: string;
  job: { id: string; title: string; companyName: string };
  history: { from: ApplicationStatus | null; to: ApplicationStatus; note: string | null; at: string }[];
};

export async function listMyApplications(supabase: Client, userId: string): Promise<StudentApplication[]> {
  const { data: apps } = await supabase
    .from("applications")
    .select("id, job_id, status, scheduled_at, applied_at, status_changed_at")
    .eq("student_id", userId)
    .order("applied_at", { ascending: false });
  if (!apps?.length) return [];
  const [{ data: jobRows }, { data: hist }] = await Promise.all([
    supabase.from("jobs").select(JOB_COLUMNS).in("id", apps.map((a) => a.job_id)),
    supabase
      .from("application_status_history")
      .select("application_id, from_status, to_status, note, created_at")
      .in("application_id", apps.map((a) => a.id))
      .order("created_at"),
  ]);
  const jobs = new Map((await withCompanyNames(supabase, jobRows ?? [])).map((j) => [j.id, j]));
  return apps.map((a) => ({
    id: a.id,
    status: a.status,
    scheduledAt: a.scheduled_at,
    appliedAt: a.applied_at,
    statusChangedAt: a.status_changed_at,
    job: { id: a.job_id, title: jobs.get(a.job_id)?.title ?? "Job", companyName: jobs.get(a.job_id)?.companyName ?? "" },
    history: (hist ?? [])
      .filter((h) => h.application_id === a.id)
      .map((h) => ({ from: h.from_status, to: h.to_status, note: h.note, at: h.created_at })),
  }));
}

export async function withdrawApplication(supabase: Client, id: string): Promise<Result> {
  const { data, error } = await supabase.rpc("withdraw_application", { p_application_id: id });
  if (error || !data) return { ok: false, message: "Something went wrong." };
  const r = data as { ok: boolean; message: string };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
}

// ---------------------------------------------------------------------------
// Company side
// ---------------------------------------------------------------------------

export async function listCompanyJobs(supabase: Client, companyId: string) {
  const { data } = await supabase.from("jobs").select(JOB_COLUMNS).eq("company_id", companyId).order("created_at", { ascending: false });
  const jobs = await withCompanyNames(supabase, data ?? []);
  const { data: counts } = jobs.length
    ? await supabase.from("applications").select("job_id").in("job_id", jobs.map((j) => j.id))
    : { data: [] as { job_id: string }[] };
  const countBy = new Map<string, number>();
  for (const c of counts ?? []) countBy.set(c.job_id, (countBy.get(c.job_id) ?? 0) + 1);
  return jobs.map((j) => ({ ...j, applicantCount: countBy.get(j.id) ?? 0 }));
}

function jobColumns(input: JobFormInput, tz: string) {
  return {
    title: input.title,
    description: input.description,
    employment_type: input.employmentType,
    work_mode: input.workMode,
    location: input.location ?? null,
    ctc_min_lpa: input.ctcMin ?? null,
    ctc_max_lpa: input.ctcMax ?? null,
    assessment_type: input.assessmentType ?? null,
    min_cgpa: input.minCgpa ?? null,
    max_backlogs: input.maxBacklogs ?? null,
    allowed_departments: input.departments.length ? input.departments : null,
    graduation_years: input.graduationYears.length ? input.graduationYears : null,
    apply_deadline: zonedLocalToUtc(input.applyDeadline, tz)!,
  };
}

const STATUS_FOR_INTENT = { draft: "draft", open: "open", close: "closed" } as const;

export async function createJob(
  supabase: Client,
  companyId: string,
  input: JobFormInput,
  tz: string,
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from("jobs")
    .insert({ ...jobColumns(input, tz), company_id: companyId, status: STATUS_FOR_INTENT[input.intent] })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: "Could not create the job." };
  return { ok: true, id: data.id };
}

export async function updateJob(supabase: Client, id: string, input: JobFormInput, tz: string): Promise<Result> {
  const { data, error } = await supabase
    .from("jobs")
    .update({ ...jobColumns(input, tz), status: STATUS_FOR_INTENT[input.intent] })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { ok: false, message: "Could not save the job." };
  return { ok: true, message: "Saved." };
}

export type Applicant = {
  id: string;
  status: ApplicationStatus;
  scheduledAt: string | null;
  appliedAt: string;
  name: string | null;
  headline: string | null;
  skills: string[];
  coverNote: string | null;
  resumePath: string;
  academics: { legal_name: string; department: string; graduation_date: string; cgpa: number; backlogs: number; verified_by_type: string };
};

export async function getCompanyJob(supabase: Client, id: string): Promise<{ job: Job; applicants: Applicant[] } | null> {
  const { data: row } = await supabase.from("jobs").select(JOB_COLUMNS).eq("id", id).maybeSingle();
  if (!row) return null;
  const [job] = await withCompanyNames(supabase, [row]);
  // RLS returns only applicants who consented to this company.
  const { data: apps } = await supabase
    .from("applications")
    .select("id, student_id, status, scheduled_at, applied_at, resume_path, cover_note, academics_snapshot")
    .eq("job_id", id)
    .order("applied_at");
  const ids = (apps ?? []).map((a) => a.student_id);
  const [{ data: names }, { data: sps }] = ids.length
    ? await Promise.all([
        supabase.from("profiles").select("id, display_name").in("id", ids),
        supabase.from("student_profiles").select("user_id, headline, skills").in("user_id", ids),
      ])
    : [{ data: [] as { id: string; display_name: string | null }[] }, { data: [] as { user_id: string; headline: string | null; skills: string[] }[] }];
  const nameBy = new Map((names ?? []).map((n) => [n.id, n.display_name]));
  const spBy = new Map((sps ?? []).map((s) => [s.user_id, s]));
  return {
    job,
    applicants: (apps ?? []).map((a) => ({
      id: a.id,
      status: a.status,
      scheduledAt: a.scheduled_at,
      appliedAt: a.applied_at,
      name: nameBy.get(a.student_id) ?? null,
      headline: spBy.get(a.student_id)?.headline ?? null,
      skills: spBy.get(a.student_id)?.skills ?? [],
      coverNote: a.cover_note,
      resumePath: a.resume_path,
      academics: a.academics_snapshot as Applicant["academics"],
    })),
  };
}

export async function setApplicationStatus(
  supabase: Client,
  input: { applicationId: string; status: ApplicationStatus; note?: string; scheduledAt?: string },
  tz: string,
): Promise<Result> {
  const scheduled = input.scheduledAt ? zonedLocalToUtc(input.scheduledAt, tz) : null;
  const { data, error } = await supabase.rpc("set_application_status", {
    p_application_id: input.applicationId,
    p_status: input.status,
    p_note: input.note ?? undefined,
    p_scheduled_at: scheduled ?? undefined,
  });
  if (error || !data) return { ok: false, message: "Could not update the status." };
  const r = data as { ok: boolean; message: string };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
}

export async function resumeSignedUrl(supabase: Client, path: string): Promise<string | null> {
  const { data } = await supabase.storage.from("resumes").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}
