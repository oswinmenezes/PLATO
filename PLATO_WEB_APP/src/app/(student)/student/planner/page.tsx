import { StudyDayRefresh } from "../study-day-refresh";
import { BellRingIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { utcToZonedLocal } from "@/lib/time";
import { listCalendarEvents } from "@/modules/events/service";
import { listStudyPlans } from "@/modules/planner/plans";
import { getStudentSchedule } from "@/modules/recruitment/student-schedule";
import { getRoadmapChoices } from "@/modules/roadmap/service";
import { buildCalendarItems } from "./items";
import { PlannerWorkspace } from "./planner-workspace";

export const metadata: Metadata = { title: "Planner · PLATO" };

export default async function PlannerPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [events, { jobs, applications }, roadmap, savedPlans] = await Promise.all([
    listCalendarEvents(supabase, viewer.userId),
    getStudentSchedule(supabase, viewer.userId),
    getRoadmapChoices(supabase, viewer.userId),
    listStudyPlans(supabase, viewer.userId),
  ]);
  const tz = viewer.timezone;
  const today = todayIn(tz);
  const items = buildCalendarItems(
    {
      events,
      jobs,
      applications,
    },
    tz,
  );

  return (
    <>
      <PageHeader
        title="Planner"
        description="At midnight, unfinished study tasks move to your next available days based on your daily time budget."
        actions={
          <Button asChild variant="outline">
            <Link href="/settings/notifications">
              <BellRingIcon />
              Reminders
            </Link>
          </Button>
        }
      />
      <StudyDayRefresh today={today} tz={tz} />
      <PlannerWorkspace
        key={today}
        roadmaps={roadmap.available}
        defaultSlug={roadmap.followingSlug ?? roadmap.available[0]?.slug ?? ""}
        today={today}
        configured={Boolean(process.env.GEMINI_API_KEY?.trim())}
        items={items}
        tz={tz}
        initialPlans={savedPlans}
      />
    </>
  );
}

function todayIn(tz: string) {
  return utcToZonedLocal(new Date().toISOString(), tz).slice(0, 10);
}
