import { CalendarDaysIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { EventKindBadge } from "@/components/event-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { eventPhase } from "@/modules/events/state";

export const metadata: Metadata = { title: "Events · Company · PLATO" };

const PHASE_LABEL = {
  cancelled: "Cancelled",
  registration_open: "Registration open",
  registration_closed: "Registration closed",
  live: "Live now",
  ended: "Ended",
} as const;

export default async function CompanyEventsPage() {
  const viewer = await requireCompanyStaff();
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("events")
    .select("id, title, kind, mode, starts_at, ends_at, registration_closes_at, status, results_published_at, registered_count")
    .eq("owner_type", "company")
    .eq("owner_id", viewer.company!.id)
    .order("starts_at", { ascending: false });

  const list = events ?? [];

  return (
    <>
      <PageHeader
        title="Events & assessments"
        description="Assessments, technical talks, and recruitment events organized by your company."
        actions={
          <Button asChild>
            <Link href="/company/events/new">
              <PlusIcon />
              New event
            </Link>
          </Button>
        }
      />

      {list.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarDaysIcon />
            </EmptyMedia>
            <EmptyTitle>No events yet</EmptyTitle>
            <EmptyDescription>Events you organize will appear here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Organized events</CardTitle>
            <CardDescription>Contests, talks, and hackathons hosted by your company.</CardDescription>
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
                  {list.map((event) => {
                    const phase = eventPhase(event);
                    const href = `/company/events/${event.id}`;
                    return (
                      <TableRow key={event.id} className="cursor-pointer hover:bg-muted/50">
                        <TableCell className="font-medium">
                          <Link href={href} className="block underline-offset-4 hover:underline">{event.title}</Link>
                        </TableCell>
                        <TableCell><Link href={href} className="block"><EventKindBadge kind={event.kind} /></Link></TableCell>
                        <TableCell className="text-muted-foreground"><Link href={href} className="block">{formatDateTime(event.starts_at, viewer.timezone)}</Link></TableCell>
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
