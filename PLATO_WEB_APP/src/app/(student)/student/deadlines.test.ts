import { describe, expect, it } from "vitest";
import { buildDeadlines } from "./deadlines";

const now = new Date("2026-12-01T00:00:00Z");
const ev = (over: Partial<Parameters<typeof buildDeadlines>[0]["events"][number]>) => ({
  id: "e",
  title: "E",
  status: "published",
  registered: false,
  starts_at: "2026-12-05T10:00:00Z",
  registration_closes_at: "2026-12-04T10:00:00Z",
  ...over,
});

describe("buildDeadlines", () => {
  it("merges jobs and events, sorted, within the window", () => {
    const r = buildDeadlines({
      now,
      days: 14,
      jobs: [
        { id: "j1", title: "SDE", companyName: "Acme", apply_deadline: "2026-12-03T00:00:00Z" },
        { id: "j2", title: "Late", companyName: "Acme", apply_deadline: "2027-01-30T00:00:00Z" },
      ],
      events: [ev({ id: "e1", registered: true }), ev({ id: "e2" }), ev({ id: "e3", status: "cancelled", registered: true })],
    });
    expect(r.map((d) => [d.key, d.label])).toEqual([
      ["job-j1", "Apply by"],
      ["reg-e2", "Register by"],
      ["event-e1", "Starts"],
    ]);
  });
});
