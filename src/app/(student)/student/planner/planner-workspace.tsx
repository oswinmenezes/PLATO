"use client";

import { useState } from "react";
import type { SavedPlan } from "@/modules/planner/plans";
import type { CalendarItem } from "./items";
import { PlanBuilder, type PlanOption } from "./plan-builder";
import { PlannerView } from "./planner-view";

/** Keeps saved plans in sync between the form and the calendar. */
export function PlannerWorkspace({
  roadmaps,
  defaultSlug,
  today,
  configured,
  items,
  tz,
  initialPlans,
}: {
  roadmaps: PlanOption[];
  defaultSlug: string;
  today: string;
  configured: boolean;
  items: CalendarItem[];
  tz: string;
  initialPlans: SavedPlan[];
}) {
  const [plans, setPlans] = useState(initialPlans);

  function savePlan(saved: SavedPlan) {
    setPlans((current) =>
      [...current.filter((plan) => plan.id !== saved.id), saved].sort((a, b) =>
        a.request.startDate.localeCompare(b.request.startDate),
      ),
    );
  }

  return (
    <>
      <PlanBuilder
        roadmaps={roadmaps}
        defaultSlug={defaultSlug}
        today={today}
        configured={configured}
        plans={plans}
        onPlanSaved={savePlan}
      />
      <PlannerView items={items} today={today} tz={tz} plans={plans} onPlanSaved={savePlan} />
    </>
  );
}
