import { describe, expect, it } from "vitest";
import { buildCalendarItems } from "./items";

describe("buildCalendarItems", () => {
  const base = { mode: "online", location: null, registration_closes_at: "2026-12-01T00:00:00Z" };
  it("buckets into the student's local day and filters what doesn't belong", () => {
    const items = buildCalendarItems(
      {
        events: [
          // 20:00 UTC on the 4th is 01:30 IST on the 5th.
          { ...base, id: "e1", title: "Mine", status: "published", registered: true, starts_at: "2026-12-04T20:00:00Z" },
          { ...base, id: "e2", title: "Open", status: "published", registered: false, starts_at: "2026-12-06T08:00:00Z" },
          { ...base, id: "e3", title: "Gone", status: "cancelled", registered: true, starts_at: "2026-12-06T08:00:00Z" },
        ],
        jobs: [
          { id: "j1", title: "SDE", companyName: "Acme", apply_deadline: "2026-12-07T10:00:00Z", eligible: true, applied: false, open: true },
          { id: "j2", title: "Quant", companyName: "Acme", apply_deadline: "2026-12-07T10:00:00Z", eligible: false, applied: false, open: true },
          { id: "j3", title: "Ops", companyName: "Acme", apply_deadline: "2026-12-07T10:00:00Z", eligible: true, applied: true, open: true },
        ],
        applications: [
          { id: "a1", status: "interview", scheduledAt: "2026-12-08T04:30:00Z", job: { id: "j9", title: "Analyst", companyName: "Beta" } },
          { id: "a2", status: "selected", scheduledAt: null, job: { id: "j8", title: "Done", companyName: "Beta" } },
        ],
      },
      "Asia/Kolkata",
    );
    expect(items.map((i) => [i.key, i.kind, i.day])).toEqual([
      ["ev-e1", "my_event", "2026-12-05"],
      ["open-e2", "open_event", "2026-12-06"],
      ["job-j1", "job_deadline", "2026-12-07"],
      ["app-a1", "assessment", "2026-12-08"],
    ]);
  });
});
