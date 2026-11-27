import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { tzAbbrev, utcToZonedLocal } from "@/lib/time";
import { getCompanyJob } from "@/modules/recruitment/service";
import { updateJobAction } from "../actions";
import { JobForm } from "../job-form";
import { Applicants } from "./applicants";

export const metadata: Metadata = { title: "Job · PLATO" };

export default async function CompanyJobPage({ params }: PageProps<"/company/jobs/[id]">) {
  const { id } = await params;
  const viewer = await requireCompanyStaff();
  const supabase = await createClient();
  const data = /^[0-9a-f-]{36}$/i.test(id) ? await getCompanyJob(supabase, id) : null;
  if (!data || data.job.company_id !== viewer.company!.id) notFound();
  const { job, applicants } = data;
  const tz = viewer.timezone;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link href="/company/jobs">
          <ArrowLeftIcon />
          All jobs
        </Link>
      </Button>
      <PageHeader title={job.title} description={`${applicants.length} applicant${applicants.length === 1 ? "" : "s"}`} />
      <Card>
        <CardHeader>
          <CardTitle>Applicants</CardTitle>
          <CardDescription>
            Academics are shown exactly as verified when the student applied. You decide; PLATO never overrides you.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Applicants applicants={applicants} tz={tz} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Job details</CardTitle>
        </CardHeader>
        <CardContent>
          <JobForm
            action={updateJobAction.bind(null, job.id)}
            tzLabel={tzAbbrev(tz)}
            status={job.status}
            defaults={{
              title: job.title,
              description: job.description,
              employmentType: job.employment_type,
              workMode: job.work_mode,
              location: job.location ?? "",
              ctcMin: job.ctc_min_lpa?.toString() ?? "",
              ctcMax: job.ctc_max_lpa?.toString() ?? "",
              assessmentType: job.assessment_type ?? "",
              minCgpa: job.min_cgpa?.toString() ?? "",
              maxBacklogs: job.max_backlogs?.toString() ?? "",
              departments: job.allowed_departments?.join(", ") ?? "",
              graduationYears: job.graduation_years?.join(", ") ?? "",
              applyDeadline: utcToZonedLocal(job.apply_deadline, tz),
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
