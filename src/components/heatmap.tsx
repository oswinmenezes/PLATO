import { cn } from "cn";
import { buildHeatmap } from "@/lib/heatmap";

const LEVEL = ["bg-muted", "bg-primary/25", "bg-primary/50", "bg-primary/75", "bg-primary"] as const;
const DAYS = ["", "Mon", "", "Wed", "", "Fri", ""];

/** Year activity grid. `unit` is the singular noun, e.g. "submission". */
export function ActivityHeatmap({
  calendar,
  end,
  unit,
  summary,
}: {
  calendar: Record<string, number>;
  end: string;
  unit: string;
  summary?: { total?: number; activeDays?: number; maxStreak?: number };
}) {
  const h = buildHeatmap(calendar, end);
  const total = summary?.total ?? h.total;
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const plural = (n: number) => `${n} ${unit}${n === 1 ? "" : "s"}`;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p>
          <span className="font-semibold tabular-nums">{total.toLocaleString("en-IN")}</span>{" "}
          <span className="text-muted-foreground">{unit}s in the past year</span>
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          Active days: <span className="font-medium text-foreground">{summary?.activeDays ?? h.activeDays}</span> · Max streak:{" "}
          <span className="font-medium text-foreground">{summary?.maxStreak ?? h.maxStreak}</span>
        </p>
      </div>
      {/* rtl scroller starts at the right edge, so the latest months show first on small screens */}
      <div className="overflow-x-auto pb-1 [direction:rtl] xl:[direction:ltr]">
        <div className="inline-flex flex-col gap-1 [direction:ltr]">
          <div className="relative ml-7 h-3 text-[10px] text-muted-foreground" style={{ width: h.weeks.length * 13 }}>
            {h.months.map((m) => (
              <span key={`${m.week}-${m.label}`} className="absolute" style={{ left: m.week * 13 }}>
                {m.label}
              </span>
            ))}
          </div>
          <div className="flex gap-[3px]">
            <div className="mr-1 flex w-6 flex-col gap-[3px] text-[10px] leading-[10px] text-muted-foreground">
              {DAYS.map((d, i) => (
                <span key={i} className="h-2.5">
                  {d}
                </span>
              ))}
            </div>
            <div role="img" aria-label={`${plural(total)} in the past year`} className="flex gap-[3px]">
              {h.weeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-[3px]">
                  {week.map((c, di) =>
                    c ? (
                      <span key={di} title={`${plural(c.count)} on ${fmt(c.date)}`} className={cn("size-2.5 rounded-[2px]", LEVEL[c.level])} />
                    ) : (
                      <span key={di} className="size-2.5" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground" aria-hidden>
        Less
        {LEVEL.map((l) => (
          <span key={l} className={cn("size-2.5 rounded-[2px]", l)} />
        ))}
        More
      </div>
    </div>
  );
}
