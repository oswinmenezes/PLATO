import { TestAppDownload } from "@/components/test-app-download";
import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { listEventsForStudent } from "@/modules/events/service";
import { EventsBrowser } from "./events-browser";

export const metadata: Metadata = { title: "Events · PLATO" };

export default async function EventsPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const events = await listEventsForStudent(supabase, viewer.userId);
  return (
    <>
      <PageHeader
        title="Events"
        actions={<TestAppDownload />}
        description="Browse contests, mock interviews, drives and talks. Register for an open event or review your bookings."
      />
      <EventsBrowser events={events} now={new Date().toISOString()} tz={viewer.timezone} />
    </>
  );
}
