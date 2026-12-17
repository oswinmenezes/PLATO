import { Launch } from "./launch";
import { TestAppDownload } from "@/components/test-app-download";
import {
  ArrowLeftIcon,
  CalendarClockIcon,
  ExternalLinkIcon,
  InfoIcon,
  MapPinIcon,
  MonitorIcon,
  TrophyIcon,
  UsersIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventKindBadge, RegisteredBadge } from "@/components/event-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatTime, tzAbbrev } from "@/lib/time";
import { EVENT_KINDS } from "@/modules/events/schemas";
import { getEventForStudent } from "@/modules/events/service";
import { eventPhase, seatsLeft } from "@/modules/events/state";
import { RegistrationButton } from "./registration-button";

export const metadata: Metadata = { title: "Event · PLATO" };

export default async function EventPage({ params }: PageProps<"/student/events/[id]">) {
  const { id } = await params;
  const viewer = await requireStudent();
  const supabase = await createClient();
  const event = /^[0-9a-f-]{36}$/i.test(id) ? await getEventForStudent(supabase, viewer.userId, id) : null;
  if (!event) notFound();

  const tz = viewer.timezone;
  const phase = eventPhase(event);
  const left = seatsLeft(event);
  const sameDay = formatDateTime(event.starts_at, tz).split(",")[0] === formatDateTime(event.ends_at, tz).split(",")[0];

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link href="/student/events">
          <ArrowLeftIcon />
          All events
        </Link>
      </Button>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader>
            <div className="flex items-start gap-2">
              <CardTitle className="min-w-0 flex-1 text-xl">{event.title}</CardTitle>
              {event.registered && <RegisteredBadge />}
              <EventKindBadge kind={event.kind} />
            </div>
            <CardDescription>{EVENT_KINDS.find((k) => k.value === event.kind)?.label}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {event.status === "cancelled" && (
              <Alert variant="destructive">
                <InfoIcon />
                <AlertTitle>This event was cancelled</AlertTitle>
              </Alert>
            )}
            {event.description ? (
              <p className="whitespace-pre-line text-sm leading-relaxed">{event.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No description.</p>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="flex gap-2">
                <CalendarClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  {formatDateTime(event.starts_at, tz)} –{" "}
                  {sameDay ? formatTime(event.ends_at, tz) : formatDateTime(event.ends_at, tz)} {tzAbbrev(tz)}
                </span>
              </p>
              <p className="flex gap-2">
                {event.mode === "online" ? (
                  <MonitorIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <span>{event.mode === "online" ? "Online" : event.location}</span>
              </p>
              <p className="flex gap-2 tabular-nums">
                <UsersIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  {event.registered_count}
                  {event.capacity !== null && ` of ${event.capacity}`} registered
                  {left !== null && left > 0 && ` · ${left} seats left`}
                </span>
              </p>
              {phase === "registration_open" && (
                <p className="text-muted-foreground">
                  Registration closes {formatDateTime(event.registration_closes_at, tz)} {tzAbbrev(tz)}
                </p>
              )}
              {event.status !== "cancelled" && phase !== "ended" && (
                <RegistrationButton
                  eventId={event.id}
                  registered={event.registered}
                  canRegister={phase === "registration_open"}
                  canCancel={phase === "registration_open" || phase === "registration_closed"}
                  full={left === 0}
                />
              )}
            </CardContent>
          </Card>

          {event.registered && event.status !== "cancelled" && phase !== "ended" && <JoinCard event={event} live={phase === "live"} />}

          {phase === "ended" && event.registered && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrophyIcon className="size-4 text-xp" />
                  Your result
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                {event.result ? (
                  <dl className="grid grid-cols-2 gap-2">
                    {event.result.rank !== null && (
                      <>
                        <dt className="text-muted-foreground">Rank</dt>
                        <dd className="font-medium tabular-nums">#{event.result.rank}</dd>
                      </>
                    )}
                    {event.result.score !== null && (
                      <>
                        <dt className="text-muted-foreground">Score</dt>
                        <dd className="font-medium tabular-nums">{event.result.score}</dd>
                      </>
                    )}
                    {event.result.remarks && <dd className="col-span-2 text-muted-foreground">{event.result.remarks}</dd>}
                  </dl>
                ) : (
                  <p className="text-muted-foreground">
                    {event.results_published_at ? "No result was recorded for you." : "Results will appear here once the organizer publishes them."}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function JoinCard({ event, live }: { event: { id:string; starts_at:string; ends_at:string; stay_minutes:number; kind: string; join_url: string | null }; live: boolean }) {
  let body: React.ReactNode;
  if (event.kind === "mcq_contest") {
    return <Card><CardContent className="space-y-4 text-sm">
      <p>{event.stay_minutes === -1 ? "Stay until the scheduled end. Answers are submitted automatically." :
        event.stay_minutes ? `Submit and leave after ${event.stay_minutes} minutes or at the scheduled end, whichever comes first.` :
        "You can submit and leave whenever you finish."}</p>
      <Launch id={event.id} starts={event.starts_at} ends={event.ends_at}/>
      <p className="text-muted-foreground">Already installed? Enter test opens this assessment using your website account.</p>
      <details open={!live}><summary className="cursor-pointer font-medium">First time? Set up Plato</summary>
        <div className="mt-3"><TestAppDownload /></div>
      </details>
    </CardContent></Card>;
  } else if (event.kind === "mock_session") {
    body = "Mock interview sessions run here in the web app as live voice interviews.";
  } else if (event.join_url) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-2 text-sm">
          <Button asChild disabled={!live}>
            <a href={event.join_url} target="_blank" rel="noopener noreferrer">
              <ExternalLinkIcon />
              Join event
            </a>
          </Button>
          {!live && <p className="text-muted-foreground">The link works best when the event starts.</p>}
        </CardContent>
      </Card>
    );
  } else {
    body = "The organizer will share joining details.";
  }
  return (
    <Alert>
      <InfoIcon />
      <AlertTitle>How to join</AlertTitle>
      <AlertDescription>{body}</AlertDescription>
    </Alert>
  );
}
