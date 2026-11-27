import { SendIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { ApplicationStatusBadge } from "@/components/job-badges";
import { PipelineStepper } from "@/components/pipeline-stepper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/time";
import { APPLICATION_STATUS_LABELS } from "@/modules/recruitment/schemas";
import { listMyApplications } from "@/modules/recruitment/service";
import { WithdrawButton } from "./withdraw-button";

export const metadata: Metadata = { title: "My applications · PLATO" };

export default async function ApplicationsPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const apps = await listMyApplications(supabase, viewer.userId);

  return (
    <>
      <PageHeader title="My applications" description="Where each application stands. Companies make every decision." />
      {apps.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SendIcon />
            </EmptyMedia>
            <EmptyTitle>No applications yet</EmptyTitle>
            <EmptyDescription>Apply to jobs you are eligible for and track them here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/student/jobs">Browse jobs</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {apps.map((a) => (
            <Card key={a.id}>
              <CardHeader>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <CardTitle>
                      <Link href={`/student/jobs/${a.job.id}`} className="hover:underline">{a.job.title}</Link>
                    </CardTitle>
                    <CardDescription>
                      {a.job.companyName} · applied {formatDate(a.appliedAt, viewer.timezone)}
                    </CardDescription>
                  </div>
                  <ApplicationStatusBadge status={a.status} />
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <PipelineStepper status={a.status} reachedStatuses={a.history.map((h) => h.to)} />
                {a.scheduledAt && (
                  <p className="text-sm">
                    {APPLICATION_STATUS_LABELS[a.status]} on{" "}
                    <span className="font-medium">{formatDateTime(a.scheduledAt, viewer.timezone)}</span>
                  </p>
                )}
                {a.history.some((h) => h.note) && (
                  <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                    {a.history
                      .filter((h) => h.note)
                      .map((h) => (
                        <li key={h.at}>
                          {APPLICATION_STATUS_LABELS[h.to]}: {h.note}
                        </li>
                      ))}
                  </ul>
                )}
                {!["selected", "rejected", "withdrawn"].includes(a.status) && (
                  <div className="flex justify-end">
                    <WithdrawButton applicationId={a.id} />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
