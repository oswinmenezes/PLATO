import type { Calendar } from "@/modules/student/coding-profiles";

export function activityByWeekday(calendar: Calendar | undefined, end: string) {
  const counts = Array<number>(7).fill(0);
  const last = Date.parse(end + "T00:00:00Z");
  for (const [day, value] of Object.entries(calendar ?? {})) {
    const date = new Date(day + "T00:00:00Z");
    const age = (last - date.getTime()) / 86400000;
    if (value > 0 && age >= 0 && age < 365) counts[date.getUTCDay()]++;
  }
  return counts;
}
