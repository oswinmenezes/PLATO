"use client";

import { CalendarXIcon, SearchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { eventPhase, seatsLeft } from "@/modules/events/state";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EVENT_KINDS } from "@/modules/events/schemas";
import type { EventListing } from "@/modules/events/service";
import { EventCard } from "./event-card";

type View = "all" | "upcoming" | "mine" | "past";

/** Client-side filtering over the (RLS-scoped) list the server sent. */
export function EventsBrowser({ events, now, tz }: { events: EventListing[]; now: string; tz: string }) {
  const [view, setView] = useState<View>("all");
  const [kind, setKind] = useState<string>("all");
  const [q, setQ] = useState("");

  const [limit, setLimit] = useState(12);
  const [clock, setClock] = useState(() => new Date(now));
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const visible = useMemo(() => {
    const t = clock.getTime();
    function priority(event: EventListing) {
      const phase = eventPhase(event, clock);
      if (phase === "ended" || phase === "cancelled") return 2;
      return phase === "registration_open" && !event.registered && seatsLeft(event) !== 0 ? 0 : 1;
    }
    const query = q.trim().toLowerCase();
    return events
      .filter((e) => {
        const ended = new Date(e.ends_at).getTime() <= t;
        if (view === "upcoming" && (ended || e.status === "cancelled")) return false;
        if (view === "mine" && !e.registered) return false;
        if (view === "past" && !ended) return false;
        if (kind !== "all" && e.kind !== kind) return false;
        if (query && !`${e.title} ${e.description}`.toLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => {
        if (view === "all" || view === "mine") {
          const rank = priority(a);
          const diff = rank - priority(b);
          if (diff) return diff;
          if (rank === 2) return b.starts_at.localeCompare(a.starts_at);
        }
        return view === "past" ? b.starts_at.localeCompare(a.starts_at) : a.starts_at.localeCompare(b.starts_at);
      });
  }, [events, clock, view, kind, q]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <Tabs value={view} onValueChange={(v) => { setView(v as View); setLimit(12); }}>
          <TabsList aria-label="Event view" className="w-full gap-1 p-1 group-data-horizontal/tabs:h-auto max-[380px]:grid max-[380px]:grid-cols-2 sm:w-fit">
            <TabsTrigger className="h-10 px-1 text-xs sm:px-3 sm:text-sm" value="all">All events</TabsTrigger>
            <TabsTrigger className="h-10 px-1 text-xs sm:px-3 sm:text-sm" value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger className="h-10 px-1 text-xs sm:px-3 sm:text-sm" value="mine">My events</TabsTrigger>
            <TabsTrigger className="h-10 px-1 text-xs sm:px-3 sm:text-sm" value="past">Past</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-2 sm:flex-row xl:ml-auto">
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search events"
              placeholder="Search events"
              value={q}
              onChange={(e) => { setQ(e.target.value); setLimit(12); }}
              className="pl-8"
            />
          </div>
          <Select value={kind} onValueChange={(value) => { setKind(value); setLimit(12); }}>
            <SelectTrigger aria-label="Filter by type" className="w-full sm:w-52">
              {/* Explicit label: Radix only learns item text once the menu has opened. */}
              <SelectValue>{kind === "all" ? "All types" : EVENT_KINDS.find((k) => k.value === kind)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {EVENT_KINDS.map((k) => (
                <SelectItem key={k.value} value={k.value}>
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {visible.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarXIcon />
            </EmptyMedia>
            <EmptyTitle>No events here</EmptyTitle>
            <EmptyDescription>
              {view === "mine" ? "Events you register for will show up here." : "Try another tab or filter."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.slice(0, limit).map((e) => (
            <EventCard key={e.id} event={e} tz={tz} now={clock} />
          ))}
          {visible.length > limit && (
            <Button variant="outline" className="col-span-full justify-self-center" onClick={() => setLimit(limit + 12)}>
              Show more events ({visible.length - limit} remaining)
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
