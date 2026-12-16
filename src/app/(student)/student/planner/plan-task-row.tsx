import { ArrowUpRightIcon, BookOpenIcon, CalendarClockIcon, LightbulbIcon, RepeatIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { PlainIconBadge } from "@/components/status-badge";
import type { PlanSource, PlanTask } from "@/modules/ai/study-plan-schema";

export const PLAN_SOURCE_LABEL: Record<PlanSource, string> = {
  roadmap: "Roadmap lesson",
  habit: "Recurring habit",
  suggestion: "Your idea",
  deadline: "Deadline prep",
};

const SOURCE_ICON: Record<PlanSource, LucideIcon> = {
  roadmap: BookOpenIcon,
  habit: RepeatIcon,
  suggestion: LightbulbIcon,
  deadline: CalendarClockIcon,
};

/** One day's task in a generated plan: source icon, specific title and why it's here. */
export function PlanTaskRow({ task }: { task: PlanTask }) {
  const Icon = SOURCE_ICON[task.source];
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <PlainIconBadge label={PLAN_SOURCE_LABEL[task.source]} className="mt-0.5 shrink-0">
        <Icon />
      </PlainIconBadge>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-words">{task.title}</p>
        <p className="text-xs text-muted-foreground">{task.reason}</p>
      </div>
      {task.lessonId && (
        <Link
          href={`/student/roadmap/${task.lessonId}`}
          aria-label={`Open lesson: ${task.title}`}
          className="mt-0.5 shrink-0 rounded focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowUpRightIcon className="size-4 text-muted-foreground" />
        </Link>
      )}
      <span className="mt-0.5 shrink-0 text-xs tabular-nums text-muted-foreground">{task.minutes} min</span>
    </li>
  );
}
