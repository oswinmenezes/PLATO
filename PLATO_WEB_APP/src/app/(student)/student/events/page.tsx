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
      <section aria-labelledby="desktop-assessments-title" className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="max-w-2xl space-y-1.5">
          <h2 id="desktop-assessments-title" className="text-lg font-semibold tracking-tight">Desktop assessments</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Some assessments run in the Plato desktop app for secure, proctored testing. Download and install Plato before your assessment, then sign in to view your exams and attend an ongoing test.
          </p>
        </div>
        <div className="shrink-0"><TestAppDownload /></div>
      </section>
      <PageHeader
        title="Events"
        description="Browse contests, mock interviews, drives and talks. Register for an open event or review your bookings."
      />
      <EventsBrowser events={events} now={new Date().toISOString()} tz={viewer.timezone} />
    </>
  );
}
