import { EMPLOYMENT_TYPES, WORK_MODES } from "./schemas";

export const employmentLabel = (v: string) => EMPLOYMENT_TYPES.find((e) => e.value === v)?.label ?? v;
export const workModeLabel = (v: string) => WORK_MODES.find((e) => e.value === v)?.label ?? v;

export function ctcLabel(min: number | null, max: number | null) {
  if (min === null && max === null) return null;
  const f = (n: number) => `${Number(n.toFixed(2))}`;
  if (min !== null && max !== null) return min === max ? `₹${f(min)} LPA` : `₹${f(min)}–${f(max)} LPA`;
  return min !== null ? `From ₹${f(min)} LPA` : `Up to ₹${f(max!)} LPA`;
}
