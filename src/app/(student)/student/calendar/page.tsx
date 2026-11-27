import { BellRingIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { utcToZonedLocal } from "@/lib/time";
import { listEventsForStudent } from "@/modules/events/service";
import { listJobsForStudent, listMyApplications } from "@/modules/recruitment/service";
import { CalendarView } from "./calendar-view";
import { buildCalendarItems } from "./items";

export const metadata: Metadata = { title: "Placement calendar · PLATO" };

export default async function CalendarPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [events, jobs, applications] = await Promise.all([
    listEventsForStudent(supabase, viewer.userId),
    listJobsForStudent(supabase, viewer.userId),
    listMyApplications(supabase, viewer.userId),
  ]);
  const tz = viewer.timezone;
  const items = buildCalendarItems(
    {
      events,
      jobs: jobs.map((j) => ({
        id: j.id,
        title: j.title,
        companyName: j.companyName,
        apply_deadline: j.apply_deadline,
        eligible: j.eligibility.eligible,
        applied: j.applicationStatus !== null,
        open: j.acceptingApplications,
      })),
      applications,
    },
    tz,
  );

  return (
    <>
      <PageHeader
        title="Placement calendar"
        description="Your events, assessments, interviews and job deadlines in one place."
        actions={
          <Button asChild variant="outline">
            <Link href="/settings/notifications">
              <BellRingIcon />
              Reminders
            </Link>
          </Button>
        }
      />
      <CalendarView items={items} today={todayIn(tz)} tz={tz} />
    </>
  );
}

function todayIn(tz: string) {
  return utcToZonedLocal(new Date().toISOString(), tz).slice(0, 10);
}
