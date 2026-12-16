import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { tzAbbrev } from "@/lib/time";
import { createCompanyEventAction } from "../actions";
import { OrgEventForm } from "@/app/(org)/org/events/event-form";

export const metadata: Metadata = { title: "New event · Company · PLATO" };

export default async function NewCompanyEventPage() {
  const viewer = await requireCompanyStaff();
  return (
    <>
      <PageHeader
        title="Create event, talk, or assessment"
        description="Post a hiring assessment (MCQ), technical talk, workshop, or hackathon for students."
      />
      <Card>
        <CardContent>
          <OrgEventForm action={createCompanyEventAction} defaults={{}} tzLabel={tzAbbrev(viewer.timezone)} isDraft />
        </CardContent>
      </Card>
    </>
  );
}
