import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePlatformAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { tzAbbrev, utcToZonedLocal } from "@/lib/time";
import { getManagedEvent } from "@/modules/events/service";
import { eventPhase } from "@/modules/events/state";
import { updateEventAction } from "../actions";
import { EventForm } from "../event-form";
import { CancelEventButton } from "./cancel-event-button";
import { ResultsEditor } from "./results-editor";

export const metadata: Metadata = { title: "Event · Admin · PLATO" };

export default async function AdminEventPage({ params }: PageProps<"/admin/events/[id]">) {
  const { id } = await params;
  const viewer = await requirePlatformAdmin();
  const supabase = await createClient();
  const data = /^[0-9a-f-]{36}$/i.test(id) ? await getManagedEvent(supabase, id) : null;
  if (!data) notFound();
  const { event, participants } = data;
  const tz = viewer.timezone;
  const phase = eventPhase(event);
  const editable = event.status !== "cancelled" && phase !== "ended";

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link href="/admin/events">
          <ArrowLeftIcon />
          All events
        </Link>
      </Button>
      <PageHeader
        title={event.title}
        description={
          event.status === "draft"
            ? "Draft: only admins can see it."
            : event.status === "cancelled"
              ? "Cancelled."
              : `${event.registered_count} registered`
        }
        actions={editable && event.status !== "draft" ? <CancelEventButton eventId={event.id} registered={event.registered_count} /> : undefined}
      />

      <Card>
        <CardHeader>
          <CardTitle>Participants and results</CardTitle>
          <CardDescription>
            {event.results_published_at
              ? "Results are published. Edits you save are visible to participants straight away."
              : "Enter results after the event, then publish them. Participants see only their own result."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResultsEditor
            eventId={event.id}
            participants={participants}
            ended={phase === "ended" && event.status !== "cancelled"}
            published={Boolean(event.results_published_at)}
          />
        </CardContent>
      </Card>

      {editable && (
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <EventForm
              action={updateEventAction.bind(null, event.id)}
              tzLabel={tzAbbrev(tz)}
              isDraft={event.status === "draft"}
              defaults={{
                title: event.title,
                description: event.description,
                kind: event.kind,
                mode: event.mode,
                location: event.location ?? "",
                joinUrl: event.join_url ?? "",
                startsAt: utcToZonedLocal(event.starts_at, tz),
                endsAt: utcToZonedLocal(event.ends_at, tz),
                registrationClosesAt: utcToZonedLocal(event.registration_closes_at, tz),
                capacity: event.capacity?.toString() ?? "",
              }}
            />
          </CardContent>
        </Card>
      )}
    </>
  );
}
