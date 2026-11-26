/** Where an event is in its life, from the viewer's clock. Pure, unit-tested. */
export type EventPhase = "cancelled" | "registration_open" | "registration_closed" | "live" | "ended";

export function eventPhase(
  e: { status: string; registration_closes_at: string; starts_at: string; ends_at: string },
  now: Date = new Date(),
): EventPhase {
  if (e.status === "cancelled") return "cancelled";
  const t = now.getTime();
  if (t >= new Date(e.ends_at).getTime()) return "ended";
  if (t >= new Date(e.starts_at).getTime()) return "live";
  if (t >= new Date(e.registration_closes_at).getTime()) return "registration_closed";
  return "registration_open";
}

export function seatsLeft(e: { capacity: number | null; registered_count: number }): number | null {
  return e.capacity === null ? null : Math.max(e.capacity - e.registered_count, 0);
}
