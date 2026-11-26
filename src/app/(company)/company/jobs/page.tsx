import { BriefcaseIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { listCompanyJobs } from "@/modules/recruitment/service";

export const metadata: Metadata = { title: "Jobs · PLATO" };

const STATUS = { draft: "Draft", open: "Open", closed: "Closed" } as const;

export default async function CompanyJobsPage() {
  const viewer = await requireCompanyStaff();
  const supabase = await createClient();
  const jobs = await listCompanyJobs(supabase, viewer.company!.id);
  return (
    <>
      <PageHeader
        title="Jobs"
        description="Post roles with eligibility rules. Only verified, eligible students can apply."
        actions={
          <Button asChild>
            <Link href="/company/jobs/new">
              <PlusIcon />
              New job
            </Link>
          </Button>
        }
      />
      {jobs.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BriefcaseIcon />
            </EmptyMedia>
            <EmptyTitle>No jobs yet</EmptyTitle>
            <EmptyDescription>Post your first role.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table className="min-w-[36rem]">
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Apply by</TableHead>
                <TableHead className="text-right">Applicants</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="font-medium">
                    <Link href={`/company/jobs/${j.id}`} className="hover:underline">{j.title}</Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{STATUS[j.status]}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(j.apply_deadline, viewer.timezone)}</TableCell>
                  <TableCell className="text-right tabular-nums">{j.applicantCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
