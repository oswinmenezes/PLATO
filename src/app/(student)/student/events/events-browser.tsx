"use client";

import { CalendarXIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EVENT_KINDS } from "@/modules/events/schemas";
import type { StudentEvent } from "@/modules/events/service";
import { EventCard } from "./event-card";

type View = "upcoming" | "mine" | "past";

/** Client-side filtering over the (RLS-scoped) list the server sent. */
export function EventsBrowser({ events, now, tz }: { events: StudentEvent[]; now: string; tz: string }) {
  const [view, setView] = useState<View>("upcoming");
  const [kind, setKind] = useState<string>("all");
  const [q, setQ] = useState("");

  const visible = useMemo(() => {
    const t = new Date(now).getTime();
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
      .sort((a, b) =>
        view === "past" ? b.starts_at.localeCompare(a.starts_at) : a.starts_at.localeCompare(b.starts_at),
      );
  }, [events, now, view, kind, q]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="mine">My events</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-2 sm:flex-row lg:ml-auto">
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search events"
              placeholder="Search events"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-8"
            />
          </div>
          <Select value={kind} onValueChange={setKind}>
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
          {visible.map((e) => (
            <EventCard key={e.id} event={e} tz={tz} />
          ))}
        </div>
      )}
    </div>
  );
}
