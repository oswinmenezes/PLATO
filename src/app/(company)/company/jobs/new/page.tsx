import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { tzAbbrev } from "@/lib/time";
import { createJobAction } from "../actions";
import { JobForm } from "../job-form";

export const metadata: Metadata = { title: "New job · PLATO" };

export default async function NewJobPage() {
  const viewer = await requireCompanyStaff();
  return (
    <>
      <PageHeader title="New job" description="Save a draft or publish it straight away." />
      <Card>
        <CardContent>
          <JobForm action={createJobAction} defaults={{}} tzLabel={tzAbbrev(viewer.timezone)} status="new" />
        </CardContent>
      </Card>
    </>
  );
}
