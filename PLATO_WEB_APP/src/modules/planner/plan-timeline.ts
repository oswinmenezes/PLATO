/** Date-range rules for saved study plans. Dates are YYYY-MM-DD strings. */

export type PlanRange = { startDate: string; finishBy: string };

/** Two plans conflict when any day belongs to both, including shared endpoints. */
export function rangesOverlap(a: PlanRange, b: PlanRange): boolean {
  return a.startDate <= b.finishBy && b.startDate <= a.finishBy;
}

export function planCoversDay(range: PlanRange, day: string): boolean {
  return range.startDate <= day && day <= range.finishBy;
}
