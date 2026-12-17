import { BriefcaseIcon, ClockIcon, IndianRupeeIcon, MapPinIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { ApplicationStatusBadge, EligibilityBadge } from "@/components/job-badges";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { ctcLabel, employmentLabel, workModeLabel } from "@/modules/recruitment/format";
import { listJobsForStudent } from "@/modules/recruitment/service";

export const metadata: Metadata = { title: "Jobs · PLATO" };

export default async function JobsPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const jobs = await listJobsForStudent(supabase, viewer.userId);
  const open = jobs.filter((j) => j.acceptingApplications);
  const verified = jobs[0]?.eligibility.verified ?? true;

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Eligibility is checked against your verified academics. You can view every job and see exactly what you miss."
      />
      {!verified && (
        <p className="rounded-lg border bg-muted/40 p-3 text-sm">
          Your academics aren&apos;t verified yet, so you can&apos;t apply.{" "}
          <Link href="/student/profile" className="font-medium underline-offset-4 hover:underline">
            Get verified
          </Link>
        </p>
      )}
      {open.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BriefcaseIcon />
            </EmptyMedia>
            <EmptyTitle>No open jobs right now</EmptyTitle>
            <EmptyDescription>New openings from verified companies will appear here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {open.map((j) => {
            const ctc = ctcLabel(j.ctc_min_lpa, j.ctc_max_lpa);
            return (
              <Link
                key={j.id}
                href={`/student/jobs/${j.id}`}
                className="flex flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium leading-snug">{j.title}</h3>
                    <p className="text-sm text-muted-foreground">{j.companyName}</p>
                  </div>
                  {j.applicationStatus ? (
                    <ApplicationStatusBadge status={j.applicationStatus} />
                  ) : (
                    <EligibilityBadge eligibility={j.eligibility} />
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <MapPinIcon className="size-4" />
                    {[j.location, workModeLabel(j.work_mode)].filter(Boolean).join(" · ")}
                  </span>
                  <span>{employmentLabel(j.employment_type)}</span>
                  {ctc && (
                    <span className="flex items-center gap-1">
                      <IndianRupeeIcon className="size-4" />
                      {ctc.replace("₹", "")}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <ClockIcon className="size-4" />
                    Apply by {formatDateTime(j.apply_deadline, viewer.timezone)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
