import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requirePlatformAdmin } from "@/lib/auth/guards";
import { tzAbbrev } from "@/lib/time";
import { createEventAction } from "../actions";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: "New event · Admin · PLATO" };

export default async function NewEventPage() {
  const viewer = await requirePlatformAdmin();
  return (
    <>
      <PageHeader title="New event" description="Save as a draft first, or publish straight away." />
      <Card>
        <CardContent>
          <EventForm action={createEventAction} defaults={{}} tzLabel={tzAbbrev(viewer.timezone)} isDraft />
        </CardContent>
      </Card>
    </>
  );
}
