import { CalendarPlusIcon, CalendarXIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { EventKindBadge } from "@/components/event-badges";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePlatformAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { listManagedEvents } from "@/modules/events/service";
import { eventPhase } from "@/modules/events/state";

export const metadata: Metadata = { title: "Events · Admin · PLATO" };

const PHASE_LABEL = {
  cancelled: "Cancelled",
  registration_open: "Registration open",
  registration_closed: "Registration closed",
  live: "Live now",
  ended: "Ended",
} as const;

export default async function AdminEventsPage() {
  const viewer = await requirePlatformAdmin();
  const supabase = await createClient();
  const events = await listManagedEvents(supabase);

  return (
    <>
      <PageHeader
        title="Events"
        description="Platform events open to all students. Colleges get their own tools later."
        actions={
          <Button asChild>
            <Link href="/admin/events/new">
              <CalendarPlusIcon />
              New event
            </Link>
          </Button>
        }
      />
      {events.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarXIcon />
            </EmptyMedia>
            <EmptyTitle>No events yet</EmptyTitle>
            <EmptyDescription>Create the first platform event.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table className="min-w-[40rem]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"><span className="sr-only">Type</span></TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Starts</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((e) => (
                <TableRow key={e.id}>
                  <TableCell><EventKindBadge kind={e.kind} /></TableCell>
                  <TableCell className="font-medium">
                    <Link href={`/admin/events/${e.id}`} className="hover:underline">{e.title}</Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(e.starts_at, viewer.timezone)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {e.status === "draft" ? "Draft" : PHASE_LABEL[eventPhase(e)]}
                    {e.results_published_at && " · Results out"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {e.registered_count}
                    {e.capacity !== null && ` / ${e.capacity}`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
