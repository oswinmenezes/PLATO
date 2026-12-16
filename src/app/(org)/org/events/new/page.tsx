import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireOrgStaff } from "@/lib/auth/guards";
import { tzAbbrev } from "@/lib/time";
import { createOrgEventAction } from "../actions";
import { OrgEventForm } from "../event-form";

export const metadata: Metadata = { title: "New event · Organization · PLATO" };

export default async function NewOrgEventPage() {
  const viewer = await requireOrgStaff();
  return (
    <>
      <PageHeader
        title="Create event"
        description="Create an assessment (MCQ, conducted on PLATO) or an event listing like a tech talk, workshop, or hackathon."
      />
      <Card>
        <CardContent>
          <OrgEventForm action={createOrgEventAction} defaults={{}} tzLabel={tzAbbrev(viewer.timezone)} isDraft />
        </CardContent>
      </Card>
    </>
  );
}
