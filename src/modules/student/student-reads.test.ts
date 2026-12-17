import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { getActiveRoadmap, getRoadmapChoices } from "@/modules/roadmap/service";
import { getStudentSchedule } from "@/modules/recruitment/student-schedule";
import { isOnboarded } from "./service";

vi.mock("server-only", () => ({}));

function fixture(rows: Record<string, unknown[]>) {
  const queries: URL[] = [];
  const db = createClient("https://example.com", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        queries.push(url);
        const data = rows[url.pathname.split("/").at(-1)!];
        return data ? Response.json(data) : Response.json({ message: "Unavailable" }, { status: 400 });
      },
    },
  });
  return { db, queries };
}

it("distinguishes an onboarding lookup failure from an unfinished signup", async () => {
  await expect(isOnboarded(fixture({}).db, "u")).rejects.toThrow("onboarding");
  expect(await isOnboarded(fixture({ student_profiles: [] }).db, "u")).toBe(false);
});

it("loads eligibility and application deadlines with four scoped queries", async () => {
  const job = {
    id: "job",
    title: "Developer",
    companies: { name: "Co" },
    min_cgpa: "7.50",
    max_backlogs: 1,
    allowed_colleges: ["org"],
    graduation_years: [2027],
    apply_deadline: "2027-01-01",
  };
  const { db, queries } = fixture({
    jobs: [job, { ...job, id: "other", min_cgpa: 9 }],
    applications: [
      { id: "app", job_id: "job", status: "assessment", scheduled_at: "2026-12-20", jobs: job },
    ],
    student_academics: [{ status: "verified", cgpa: 8, backlogs: 0, graduation_date: "2027-05-01" }],
    student_affiliations: [{ organization_id: "org", organizations: { name: "College" } }],
  });
  const results = await getStudentSchedule(db, "u");
  expect(queries).toHaveLength(4);
  expect(queries.find((q) => q.pathname.endsWith("/applications"))?.searchParams.get("student_id")).toBe(
    "eq.u",
  );
  expect(results.jobs).toMatchObject([
    { applied: true, eligible: true },
    { applied: false, eligible: false },
  ]);
  expect(results.applications[0]).toMatchObject({
    scheduledAt: "2026-12-20",
    job: { companyName: "Co" },
  });
  expect(results.collegeName).toBe("College");
});

it("orders active milestones and keeps completed lessons out of the next task", async () => {
  const milestone = (position: number) => ({
    position,
    roadmap_id: "r",
    roadmap_lessons: [{ id: String(position), position, topic_id: String(position), est_minutes: 30 }],
  });
  const roadmap = {
    id: "r",
    slug: "web",
    title: "Web",
    roadmap_milestones: [milestone(2), milestone(1)],
  };
  const { db, queries } = fixture({
    student_roadmaps: [{ roadmaps: roadmap }],
    topics: [],
    lesson_progress: [{ lesson_id: "1", source: "check" }],
    topic_mastery: [],
    roadmaps: [{ ...roadmap, student_roadmaps: [{ status: "active" }] }],
  });
  const { view } = await getActiveRoadmap(db, "u");
  expect(queries).toHaveLength(4);
  expect(view?.milestones.map((m) => m.position)).toEqual([1, 2]);
  expect(view).toMatchObject({ completed: 1, next: { id: "2" }, percent: 50 });
  expect(await getRoadmapChoices(db, "u")).toMatchObject({
    followingSlug: "web",
    available: [{ lessons: 2, hours: 1 }],
  });
});
