import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getCompanyJob } from "@/modules/recruitment/service";
import { Applicants } from "./applicants";
import { JobDetails } from "./job-details";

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
          <CardTitle>Job details</CardTitle>
          <CardDescription>Job postings are read-only once created.</CardDescription>
        </CardHeader>
        <CardContent>
          <JobDetails job={job} tzLabel={tz} />
        </CardContent>
      </Card>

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
    </>
  );
}
