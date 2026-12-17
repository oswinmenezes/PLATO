import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { checkEligibility, type JobCriteria } from "./eligibility";
import type { ApplicationStatus, StudentApplication } from "./service";
import type { Academics } from "@/modules/student/service";

type ScheduledJob = JobCriteria & {
  id: string;
  title: string;
  apply_deadline: string;
  companies: { name: string } | null;
};

type ApplicationRow = {
  id: string;
  job_id: string;
  status: ApplicationStatus;
  scheduled_at: string | null;
  jobs: { title: string; companies: { name: string } | null } | null;
};

type AcademicSummary = Pick<
  Academics,
  "cgpa" | "backlogs" | "department" | "graduation_date" | "status" | "verified_by_type"
>;

/** Dashboard and calendar only need deadlines, eligibility and application summaries.
 * Use the same RLS client as the full Jobs and Applications pages.
 */
export async function getStudentSchedule(supabase: SupabaseClient, userId: string) {
  const [jobs, apps, academic, affiliation] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        "id, title, apply_deadline, companies(name), min_cgpa, max_backlogs, allowed_departments, graduation_years, allowed_colleges",
      )
      .eq("status", "open")
      .gt("apply_deadline", new Date().toISOString())
      .order("apply_deadline")
      .limit(300)
      .returns<ScheduledJob[]>(),
    supabase
      .from("applications")
      .select("id, job_id, status, scheduled_at, jobs(title, companies(name))")
      .eq("student_id", userId)
      .order("applied_at", { ascending: false })
      .returns<ApplicationRow[]>(),
    supabase
      .from("student_academics")
      .select("cgpa, backlogs, department, graduation_date, status, verified_by_type")
      .eq("user_id", userId)
      .maybeSingle<AcademicSummary>(),
    supabase
      .from("student_affiliations")
      .select("organization_id, organizations(name)")
      .eq("student_id", userId)
      .eq("status", "active")
      .maybeSingle<{ organization_id: string; organizations: { name: string } | null }>(),
  ]);
  if (jobs.error || apps.error || academic.error || affiliation.error) {
    throw new Error("Could not load the placement schedule.");
  }

  const academics = academic.data;
  const verified =
    academics?.status === "verified"
      ? {
          ...academics,
          cgpa: Number(academics.cgpa),
          organization_id: affiliation.data?.organization_id ?? null,
        }
      : null;
  const applied = new Set(apps.data.map((a) => a.job_id));
  const applications: Pick<StudentApplication, "id" | "status" | "scheduledAt" | "job">[] =
    apps.data.map((a) => ({
      id: a.id,
      status: a.status,
      scheduledAt: a.scheduled_at,
      job: {
        id: a.job_id,
        title: a.jobs?.title ?? "Job",
        companyName: a.jobs?.companies?.name ?? "Company",
      },
    }));
  return {
    academics,
    collegeName: affiliation.data?.organizations?.name,
    applications,
    jobs: jobs.data.map((job) => ({
      id: job.id,
      title: job.title,
      companyName: job.companies?.name ?? "Company",
      apply_deadline: job.apply_deadline,
      open: true,
      applied: applied.has(job.id),
      eligible: checkEligibility(
        { ...job, min_cgpa: job.min_cgpa === null ? null : Number(job.min_cgpa) },
        verified,
      ).eligible,
    })),
  };
}
