import { Launch } from "./[id]/launch";
import { MapPinIcon, MonitorIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { EventKindBadge, RegisteredBadge } from "@/components/event-badges";
import { formatDateTime, tzAbbrev } from "@/lib/time";
import { eventPhase, seatsLeft } from "@/modules/events/state";
import { RegistrationButton } from "./[id]/registration-button";
import { Button } from "@/components/ui/button";
import type { EventListing } from "@/modules/events/service";

export function EventCard({ event, tz, now }: { event: EventListing; tz: string; now: Date }) {
  const left = seatsLeft(event);
  const phase = eventPhase(event, now);
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 font-medium leading-snug wrap-anywhere">
          <Link href={`/student/events/${event.id}`} className="hover:underline">{event.title}</Link>
        </h3>
        <div className="flex shrink-0 gap-1">
          {event.registered && <RegisteredBadge />}
          <EventKindBadge kind={event.kind} />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {formatDateTime(event.starts_at, tz)} {tzAbbrev(tz)}
      </p>
      {phase === "registration_open" && left !== 0 && !event.registered && (
        <p className="text-sm">Register by {formatDateTime(event.registration_closes_at, tz)}</p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          {event.mode === "online" ? <MonitorIcon className="size-4" /> : <MapPinIcon className="size-4" />}
          <span className="truncate">{event.mode === "online" ? "Online" : event.location}</span>
        </span>
        <span className="flex items-center gap-1.5 tabular-nums">
          <UsersIcon className="size-4" />
          {event.registered_count}
          {event.capacity !== null && ` / ${event.capacity}`} registered
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <Button asChild variant="outline" size="sm">
          <Link href={`/student/events/${event.id}`} aria-label={`View details for ${event.title}`}>Details</Link>
        </Button>
        {event.registered && phase === "live" && event.kind === "mcq_contest" ? (
          <Launch id={event.id} starts={event.starts_at} ends={event.ends_at} />
        ) : event.registered ? (
          <span className="text-sm font-medium">{phase === "cancelled" ? "Cancelled" : "Registered"}</span>
        ) : phase === "registration_open" && left !== 0 ? (
          <RegistrationButton eventId={event.id} registered={false} canRegister canCancel={false} full={false} />
        ) : (
          <span className="text-sm text-muted-foreground">
            {phase === "ended" ? "Ended" : phase === "cancelled" ? "Cancelled" : phase === "live" ? "Live" :
              phase === "registration_open" ? "Full" : "Registration closed"}
          </span>
        )}
      </div>
    </article>
  );
}
