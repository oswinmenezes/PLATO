/** Merge job and event dates into one sorted "upcoming deadlines" list. Pure. */
export type DeadlineItem = {
  key: string;
  kind: "job" | "event";
  title: string;
  href: string;
  label: string;
  at: string;
};

type JobLike = { id: string; title: string; companyName: string; apply_deadline: string };
type EventLike = {
  id: string;
  title: string;
  status: string;
  registered: boolean;
  starts_at: string;
  registration_closes_at: string;
};

export function buildDeadlines({
  jobs,
  events,
  days,
  now = new Date(),
}: {
  jobs: JobLike[];
  events: EventLike[];
  days: number;
  now?: Date;
}): DeadlineItem[] {
  const start = now.getTime();
  const end = start + days * 86_400_000;
  const within = (iso: string) => {
    const t = new Date(iso).getTime();
    return t > start && t <= end;
  };
  const items: DeadlineItem[] = [];
  for (const j of jobs) {
    if (within(j.apply_deadline)) {
      items.push({ key: `job-${j.id}`, kind: "job", title: `${j.title} · ${j.companyName}`, href: `/student/jobs/${j.id}`, label: "Apply by", at: j.apply_deadline });
    }
  }
  for (const e of events) {
    if (e.status === "cancelled") continue;
    if (e.registered && within(e.starts_at)) {
      items.push({ key: `event-${e.id}`, kind: "event", title: e.title, href: `/student/events/${e.id}`, label: "Starts", at: e.starts_at });
    } else if (!e.registered && within(e.registration_closes_at)) {
      items.push({ key: `reg-${e.id}`, kind: "event", title: e.title, href: `/student/events/${e.id}`, label: "Register by", at: e.registration_closes_at });
    }
  }
  return items.sort((a, b) => a.at.localeCompare(b.at));
}
