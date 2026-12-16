import { BellRingIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { utcToZonedLocal } from "@/lib/time";
import { listEventsForStudent } from "@/modules/events/service";
import { listStudyPlans } from "@/modules/planner/plans";
import { listJobsForStudent, listMyApplications } from "@/modules/recruitment/service";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { buildCalendarItems } from "./items";
import { PlannerWorkspace } from "./planner-workspace";

export const metadata: Metadata = { title: "Planner · PLATO" };

export default async function PlannerPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [events, jobs, applications, roadmap, savedPlans] = await Promise.all([
    listEventsForStudent(supabase, viewer.userId),
    listJobsForStudent(supabase, viewer.userId),
    listMyApplications(supabase, viewer.userId),
    getRoadmapOverview(supabase, viewer.userId),
    listStudyPlans(supabase, viewer.userId),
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
        title="Planner"
        description="Build a study plan with Plato and see your events, assessments, interviews and deadlines."
        actions={
          <Button asChild variant="outline">
            <Link href="/settings/notifications">
              <BellRingIcon />
              Reminders
            </Link>
          </Button>
        }
      />
      <PlannerWorkspace
        roadmaps={roadmap.available.map((r) => ({
          slug: r.slug,
          title: r.title,
          lessons: r.lessons,
          hours: r.hours,
        }))}
        defaultSlug={roadmap.followingSlug ?? roadmap.available[0]?.slug ?? ""}
        today={todayIn(tz)}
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
