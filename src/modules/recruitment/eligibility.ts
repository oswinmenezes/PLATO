/**
 * Display copy of the eligibility rules. The database function
 * private.job_eligibility() is the authority (apply_to_job uses it); this
 * mirror only lets lists show a quick result without a call per job.
 * Keep the messages identical.
 */
export type JobCriteria = {
  min_cgpa: number | null;
  max_backlogs: number | null;
  allowed_departments: string[] | null;
  graduation_years: number[] | null;
  allowed_colleges: string[] | null;
};

export type VerifiedAcademics = {
  cgpa: number;
  backlogs: number;
  department: string;
  graduation_date: string; // YYYY-MM-DD
  organization_id: string | null; // active college
};

export type Eligibility = { eligible: boolean; verified: boolean; reasons: string[] };

const two = (n: number) => n.toFixed(2);

export function checkEligibility(job: JobCriteria, a: VerifiedAcademics | null): Eligibility {
  if (!a) return { eligible: false, verified: false, reasons: ["Your academics are not verified yet."] };
  const reasons: string[] = [];
  const year = Number(a.graduation_date.slice(0, 4));

  if (job.min_cgpa !== null && a.cgpa < job.min_cgpa) {
    reasons.push(`CGPA ${two(a.cgpa)}, needs ${two(job.min_cgpa)}`);
  }
  if (job.max_backlogs !== null && a.backlogs > job.max_backlogs) {
    reasons.push(`${a.backlogs} active backlog(s), allows at most ${job.max_backlogs}`);
  }
  if (job.allowed_departments?.length) {
    const dept = a.department.trim().toLowerCase();
    if (!job.allowed_departments.some((d) => d.trim().toLowerCase() === dept)) {
      reasons.push(`Department ${a.department} is not in: ${job.allowed_departments.join(", ")}`);
    }
  }
  if (job.graduation_years?.length && !job.graduation_years.includes(year)) {
    reasons.push(`Graduating ${year}, open to ${job.graduation_years.join(", ")}`);
  }
  if (job.allowed_colleges?.length && (!a.organization_id || !job.allowed_colleges.includes(a.organization_id))) {
    reasons.push("Open only to selected colleges");
  }
  return { eligible: reasons.length === 0, verified: true, reasons };
}
