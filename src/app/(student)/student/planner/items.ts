import { utcToZonedLocal } from "@/lib/time";

/** Everything the placement calendar shows, already bucketed into the student's local days. */
export type CalendarKind = "my_event" | "open_event" | "job_deadline" | "assessment";
export type CalendarItem = {
  key: string;
  kind: CalendarKind;
  day: string; // YYYY-MM-DD in the student's timezone
  at: string; // UTC ISO
  title: string;
  detail: string;
  href: string;
};

type EventLike = {
  id: string;
  title: string;
  status: string;
  mode: string;
  location: string | null;
  registered: boolean;
  starts_at: string;
  registration_closes_at: string;
};
type JobLike = { id: string; title: string; companyName: string; apply_deadline: string; eligible: boolean; applied: boolean; open: boolean };
type ApplicationLike = { id: string; status: string; scheduledAt: string | null; job: { id: string; title: string; companyName: string } };

export function buildCalendarItems(
  { events, jobs, applications }: { events: EventLike[]; jobs: JobLike[]; applications: ApplicationLike[] },
  tz: string,
): CalendarItem[] {
  const dayOf = (iso: string) => utcToZonedLocal(iso, tz).slice(0, 10);
  const items: CalendarItem[] = [];

  for (const e of events) {
    if (e.status === "cancelled") continue;
    const where = e.mode === "online" ? "Online" : (e.location ?? "In person");
    if (e.registered) {
      items.push({ key: `ev-${e.id}`, kind: "my_event", day: dayOf(e.starts_at), at: e.starts_at, title: e.title, detail: where, href: `/student/events/${e.id}` });
    } else {
      items.push({ key: `open-${e.id}`, kind: "open_event", day: dayOf(e.starts_at), at: e.starts_at, title: e.title, detail: `${where} · not registered`, href: `/student/events/${e.id}` });
    }
  }
  for (const j of jobs) {
    if (!j.open || j.applied || !j.eligible) continue;
    items.push({ key: `job-${j.id}`, kind: "job_deadline", day: dayOf(j.apply_deadline), at: j.apply_deadline, title: `Apply by: ${j.title}`, detail: j.companyName, href: `/student/jobs/${j.id}` });
  }
  for (const a of applications) {
    if (!a.scheduledAt || (a.status !== "assessment" && a.status !== "interview")) continue;
    items.push({
      key: `app-${a.id}`,
      kind: "assessment",
      day: dayOf(a.scheduledAt),
      at: a.scheduledAt,
      title: `${a.status === "assessment" ? "Assessment" : "Interview"}: ${a.job.title}`,
      detail: a.job.companyName,
      href: "/student/applications",
    });
  }
  return items.sort((x, y) => x.at.localeCompare(y.at));
}
