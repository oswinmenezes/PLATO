import { CheckIcon, CircleXIcon, UndoIcon } from "lucide-react";
import { cn } from "cn";
import { APPLICATION_STATUS_LABELS, PIPELINE } from "@/modules/recruitment/schemas";

/**
 * Applied -> Shortlisted -> Assessment -> Interview -> Selected.
 * Rejected/withdrawn mark the stage where the application stopped.
 */
export function PipelineStepper({
  status,
  reachedStatuses,
}: {
  status: string;
  /** Every status the application has been in (from history). */
  reachedStatuses: string[];
}) {
  const closedEarly = status === "rejected" || status === "withdrawn";
  const lastReached = Math.max(...reachedStatuses.map((s) => PIPELINE.indexOf(s as (typeof PIPELINE)[number])), 0);
  const current = closedEarly ? lastReached : PIPELINE.indexOf(status as (typeof PIPELINE)[number]);

  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-xs" aria-label="Application progress">
      {PIPELINE.map((step, i) => {
        const done = i < current || (i === current && status === "selected");
        const here = i === current && !done;
        const stoppedHere = closedEarly && i === current;
        return (
          <li key={step} className="flex items-center gap-1">
            <span
              className={cn(
                "flex items-center gap-1 rounded-full border px-2 py-0.5",
                done && "border-primary bg-primary text-primary-foreground",
                here && !stoppedHere && "border-primary text-primary",
                stoppedHere && "border-destructive text-destructive",
                !done && !here && "text-muted-foreground",
              )}
              aria-current={here ? "step" : undefined}
            >
              {done && <CheckIcon className="size-3" />}
              {stoppedHere && (status === "rejected" ? <CircleXIcon className="size-3" /> : <UndoIcon className="size-3" />)}
              {stoppedHere ? `${APPLICATION_STATUS_LABELS[step]} · ${APPLICATION_STATUS_LABELS[status]}` : APPLICATION_STATUS_LABELS[step]}
            </span>
            {i < PIPELINE.length - 1 && <span className="h-px w-3 bg-border" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
