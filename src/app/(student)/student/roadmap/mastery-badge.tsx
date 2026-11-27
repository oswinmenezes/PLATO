import { CircleAlertIcon, CircleCheckIcon, GaugeIcon, ShieldCheckIcon } from "lucide-react";
import { IconBadge } from "@/components/status-badge";
import type { MasteryLevel } from "@/modules/roadmap/mastery";

/** Icon-only lesson state (label in tooltip, per PLAN.md). */
export function LessonStateBadge({ done, mastery }: { done: boolean; mastery: MasteryLevel | null }) {
  if (done) {
    return (
      <IconBadge label="Completed: topic check passed">
        <CircleCheckIcon />
      </IconBadge>
    );
  }
  if (mastery === "weak") {
    return (
      <IconBadge label="Needs revision: last topic check below the pass mark" variant="outline" className="text-destructive">
        <CircleAlertIcon />
      </IconBadge>
    );
  }
  return null;
}

export function MasteryBadge({ level }: { level: MasteryLevel }) {
  const map = {
    weak: { label: "Mastery: weak, revise this topic", icon: CircleAlertIcon, className: "text-destructive", variant: "outline" as const },
    learning: { label: "Mastery: learning", icon: GaugeIcon, className: "", variant: "outline" as const },
    strong: { label: "Mastery: strong", icon: ShieldCheckIcon, className: "", variant: "default" as const },
  }[level];
  const Icon = map.icon;
  return (
    <IconBadge label={map.label} variant={map.variant} className={map.className}>
      <Icon />
    </IconBadge>
  );
}
