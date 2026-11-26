import { MapPinIcon, MonitorIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { EventKindBadge, RegisteredBadge } from "@/components/event-badges";
import { formatDateTime, tzAbbrev } from "@/lib/time";
import { seatsLeft } from "@/modules/events/state";
import type { StudentEvent } from "@/modules/events/service";

export function EventCard({ event, tz }: { event: StudentEvent; tz: string }) {
  const left = seatsLeft(event);
  return (
    <Link
      href={`/student/events/${event.id}`}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 font-medium leading-snug">{event.title}</h3>
        <div className="flex shrink-0 gap-1">
          {event.registered && <RegisteredBadge />}
          <EventKindBadge kind={event.kind} />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {formatDateTime(event.starts_at, tz)} {tzAbbrev(tz)}
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          {event.mode === "online" ? <MonitorIcon className="size-4" /> : <MapPinIcon className="size-4" />}
          <span className="truncate">{event.mode === "online" ? "Online" : event.location}</span>
        </span>
        <span className="flex items-center gap-1.5 tabular-nums">
          <UsersIcon className="size-4" />
          {event.registered_count}
          {event.capacity !== null && ` / ${event.capacity}`} registered
          {left === 0 && <span className="text-destructive"> · Full</span>}
        </span>
        {event.status === "cancelled" && <span className="text-destructive">Cancelled</span>}
      </div>
    </Link>
  );
}
