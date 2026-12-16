import { CalendarDaysIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { EventKindBadge } from "@/components/event-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireOrgStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { listManagedEvents } from "@/modules/events/service";
import { eventPhase } from "@/modules/events/state";

export const metadata: Metadata = { title: "Events · Organization · PLATO" };

const PHASE_LABEL = {
  cancelled: "Cancelled",
  registration_open: "Registration open",
  registration_closed: "Registration closed",
  live: "Live now",
  ended: "Ended",
} as const;

export default async function OrgEventsPage() {
  const viewer = await requireOrgStaff();
  const supabase = await createClient();
  const realEvents = await listManagedEvents(supabase);
  const tz = viewer.timezone;
  const now = new Date();
  const demoEvents = realEvents.length === 0 ? [
    { id: "demo-event-1", title: "Aptitude Assessment - Batch 2026", kind: "mcq_contest" as const, owner_type: "platform" as const, mode: "online" as const, location: null, join_url: null, starts_at: new Date(now.getTime()-86400000*3).toISOString(), ends_at: new Date(now.getTime()-86400000*3+7200000).toISOString(), registration_closes_at: new Date(now.getTime()-86400000*4).toISOString(), capacity: 200, registered_count: 148, status: "published" as const, results_published_at: new Date(now.getTime()-86400000*2).toISOString(), description: "" },
    { id: "demo-event-2", title: "Expert Talk: Careers in Cloud", kind: "other" as const, owner_type: "platform" as const, mode: "online" as const, location: null, join_url: null, starts_at: new Date(now.getTime()+86400000*5).toISOString(), ends_at: new Date(now.getTime()+86400000*5+5400000).toISOString(), registration_closes_at: new Date(now.getTime()+86400000*4).toISOString(), capacity: 300, registered_count: 86, status: "published" as const, results_published_at: null, description: "" },
    { id: "demo-event-3", title: "Hackathon Announcement: Build for Placements", kind: "other" as const, owner_type: "platform" as const, mode: "offline" as const, location: "Main Auditorium", join_url: null, starts_at: new Date(now.getTime()+86400000*12).toISOString(), ends_at: new Date(now.getTime()+86400000*13).toISOString(), registration_closes_at: new Date(now.getTime()+86400000*10).toISOString(), capacity: 120, registered_count: 54, status: "published" as const, results_published_at: null, description: "" },
  ] : [];
  const events = realEvents.length > 0 ? realEvents : demoEvents;
  const showingDemo = realEvents.length === 0;

  return (
    <>
      <PageHeader
        title="Events & assessments"
        description="All events and assessments you organize — contests, mock sessions, expert talks, hackathon announcements, and more. Open one to see participants, leaderboard, and analytics."
        actions={
          <Button asChild>
            <Link href="/org/events/new">
              <PlusIcon />
              New event
            </Link>
          </Button>
        }
      />

      {events.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarDaysIcon />
            </EmptyMedia>
            <EmptyTitle>No events yet</EmptyTitle>
            <EmptyDescription>Events and assessments you organize will appear here with their leaderboard and analytics.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Organized so far</CardTitle>
            <CardDescription>Assessments, contests, talks by experts, hackathons, and other events. Click an item to view its leaderboard and (for assessments) analytics.{showingDemo ? " (Showing sample data for testing.)" : ""}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table className="min-w-[44rem]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Registered</TableHead>
                    <TableHead className="w-24"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => {
                    const phase = eventPhase(event);
                    const href = `/org/events/${event.id}`;
                    return (
                      <TableRow key={event.id} className="cursor-pointer hover:bg-muted/50">
                        <TableCell className="font-medium">
                          <Link href={href} className="block underline-offset-4 hover:underline">{event.title}</Link>
                        </TableCell>
                        <TableCell><Link href={href} className="block"><EventKindBadge kind={event.kind} /></Link></TableCell>
                        <TableCell className="text-muted-foreground"><Link href={href} className="block">{formatDateTime(event.starts_at, tz)}</Link></TableCell>
                        <TableCell className="text-muted-foreground"><Link href={href} className="block">{PHASE_LABEL[phase]}</Link></TableCell>
                        <TableCell className="text-right tabular-nums"><Link href={href} className="block">{event.registered_count}</Link></TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="ghost" size="sm">
                            <Link href={href}>Open</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
