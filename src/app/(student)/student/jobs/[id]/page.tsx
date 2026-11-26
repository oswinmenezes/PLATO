import {
  ArrowLeftIcon,
  CalendarClockIcon,
  CircleCheckIcon,
  CircleXIcon,
  IndianRupeeIcon,
  MapPinIcon,
  NotebookPenIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApplicationStatusBadge, EligibilityBadge } from "@/components/job-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, tzAbbrev } from "@/lib/time";
import { ctcLabel, employmentLabel, workModeLabel } from "@/modules/recruitment/format";
import { APPLICATION_STATUS_LABELS } from "@/modules/recruitment/schemas";
import { getJobForStudent } from "@/modules/recruitment/service";
import { ASSESSMENT_TYPES } from "@/modules/student/schemas";
import { ApplyDialog } from "./apply-dialog";

export const metadata: Metadata = { title: "Job · PLATO" };

export default async function JobPage({ params }: PageProps<"/student/jobs/[id]">) {
  const { id } = await params;
  const viewer = await requireStudent();
  const supabase = await createClient();
  const job = /^[0-9a-f-]{36}$/i.test(id) ? await getJobForStudent(supabase, viewer.userId, id) : null;
  if (!job) notFound();

  const tz = viewer.timezone;
  const open = job.acceptingApplications;
  const ctc = ctcLabel(job.ctc_min_lpa, job.ctc_max_lpa);
  const criteria: [string, string][] = [
    ["Minimum CGPA", job.min_cgpa !== null ? job.min_cgpa.toFixed(2) : "Any"],
    ["Active backlogs", job.max_backlogs !== null ? `At most ${job.max_backlogs}` : "Any"],
    ["Departments", job.allowed_departments?.join(", ") || "Any"],
    ["Graduation year", job.graduation_years?.join(", ") || "Any"],
  ];
  if (job.allowed_colleges?.length) criteria.push(["Colleges", "Selected colleges only"]);

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link href="/student/jobs">
          <ArrowLeftIcon />
          All jobs
        </Link>
      </Button>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <CardTitle className="text-xl">{job.title}</CardTitle>
                <CardDescription>{job.companyName}</CardDescription>
              </div>
              {job.applicationStatus ? (
                <ApplicationStatusBadge status={job.applicationStatus} />
              ) : (
                <EligibilityBadge eligibility={job.eligibility} />
              )}
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <MapPinIcon className="size-4" />
                {[job.location, workModeLabel(job.work_mode)].filter(Boolean).join(" · ")}
              </span>
              <span>{employmentLabel(job.employment_type)}</span>
              {ctc && (
                <span className="flex items-center gap-1">
                  <IndianRupeeIcon className="size-4" />
                  {ctc.replace("₹", "")}
                </span>
              )}
              {job.assessment_type && (
                <span>Assessment: {ASSESSMENT_TYPES.find((a) => a.value === job.assessment_type)?.label}</span>
              )}
            </div>
            {job.description ? (
              <p className="whitespace-pre-line text-sm leading-relaxed">{job.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No description.</p>
            )}
            <section>
              <h3 className="mb-2 font-medium">Eligibility</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                {criteria.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="flex gap-2">
                <CalendarClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  Apply by {formatDateTime(job.apply_deadline, tz)} {tzAbbrev(tz)}
                </span>
              </p>

              {job.applicationStatus ? (
                <Alert>
                  <CircleCheckIcon />
                  <AlertTitle>{APPLICATION_STATUS_LABELS[job.applicationStatus]}</AlertTitle>
                  <AlertDescription>
                    <Link href="/student/applications" className="underline">Track your application</Link>
                  </AlertDescription>
                </Alert>
              ) : !open ? (
                <p className="text-muted-foreground">This job is no longer accepting applications.</p>
              ) : job.eligibility.eligible ? (
                <>
                  <p className="flex items-center gap-2 text-primary">
                    <CircleCheckIcon className="size-4" />
                    You meet every requirement.
                  </p>
                  <ApplyDialog
                    jobId={job.id}
                    jobTitle={job.title}
                    companyName={job.companyName}
                    userId={viewer.userId}
                    resumePath={job.resumePath}
                  />
                </>
              ) : (
                <Alert variant="destructive">
                  <CircleXIcon />
                  <AlertTitle>{job.eligibility.verified ? "You can't apply yet" : "Verify your academics first"}</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc pl-4">
                      {job.eligibility.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    {!job.eligibility.verified && (
                      <Link href="/student/profile" className="underline">Go to my profile</Link>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {/* Study planner arrives in Phase 5. */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0}>
                    <Button variant="outline" className="w-full" disabled>
                      <NotebookPenIcon />
                      Plan my prep
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Coming with the study planner</TooltipContent>
              </Tooltip>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
