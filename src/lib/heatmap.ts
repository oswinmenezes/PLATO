/** Year heatmap layout (GitHub/LeetCode style): 53 week columns × 7 days, Sunday first. */
export type HeatCell = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 } | null;
export type Heatmap = { weeks: HeatCell[][]; months: { week: number; label: string }[]; total: number; activeDays: number; maxStreak: number };

const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function buildHeatmap(calendar: Record<string, number>, endIso: string): Heatmap {
  const end = Date.parse(`${endIso.slice(0, 10)}T00:00:00Z`);
  const firstDay = end - 364 * DAY;
  const start = firstDay - new Date(firstDay).getUTCDay() * DAY; // back to Sunday
  const inRange = Object.entries(calendar).filter(([d]) => {
    const t = Date.parse(`${d}T00:00:00Z`);
    return t >= firstDay && t <= end;
  });
  const max = Math.max(0, ...inRange.map(([, n]) => n));

  const weeks: HeatCell[][] = [];
  const months: { week: number; label: string }[] = [];
  let lastMonth = -1;
  for (let w = 0, t = start; t <= end; w++) {
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d++, t += DAY) {
      if (t < firstDay || t > end) {
        col.push(null);
        continue;
      }
      const date = iso(t);
      const count = calendar[date] ?? 0;
      const level = count === 0 || max === 0 ? 0 : (Math.min(4, Math.ceil((count / max) * 4)) as 1 | 2 | 3 | 4);
      col.push({ date, count, level });
      const m = new Date(t).getUTCMonth();
      if (m !== lastMonth && new Date(t).getUTCDate() <= 7) {
        months.push({ week: w, label: monthFormat.format(t) });
        lastMonth = m;
      }
    }
    weeks.push(col);
  }

  let maxStreak = 0;
  let run = 0;
  for (let t = firstDay; t <= end; t += DAY) {
    run = (calendar[iso(t)] ?? 0) > 0 ? run + 1 : 0;
    maxStreak = Math.max(maxStreak, run);
  }
  return {
    weeks,
    months,
    total: inRange.reduce((s, [, n]) => s + n, 0),
    activeDays: inRange.filter(([, n]) => n > 0).length,
    maxStreak,
  };
}
