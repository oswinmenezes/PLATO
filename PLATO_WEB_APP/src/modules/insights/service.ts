import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { defaults, mean, readiness, roles, skills, type Metric } from "./skills";

export type Practice = {
  role: string | null;
  skills: Metric[];
  assessment: Metric;
  synthetic: boolean;
};
type College = { college: string; mine: boolean; top3: number; top5: number; total: number };
type Report = { students: Practice[]; colleges: College[]; scores: number[] };

function summarize(students: Practice[]) {
  const totals = [0, 0, 0, 0];
  for (const s of students) totals[readiness(s, defaults).stage]++;
  const [ready, nearly, needs, unassessed] = totals;
  return { ready, nearly, needs, unassessed, total: students.length - unassessed };
}

export function buildInsights({ students, colleges, scores }: Report) {
  const groups = new Map<string, Practice[]>();
  for (const s of students) {
    const role = roles.find(([slug]) => slug === s.role)?.[1] ?? "No active roadmap";
    const group = groups.get(role) ?? [];
    group.push(s);
    groups.set(role, group);
  }
  const byRole = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  const gap = (role: string, group: Practice[]) => ({
    role,
    rows: skills.map((skill, i) => ({
      skill,
      student: mean(group.map((s) => s.skills[i])),
      requirement: defaults[i],
    })),
  });
  const myCollege = colleges.find((c) => c.mine);
  let position = 0;
  const leaderboard = colleges.map((college, index) => {
    if (college.top3 !== colleges[index - 1]?.top3) position = index + 1;
    return { ...college, position };
  });
  return {
    synthetic: students.some((s) => s.synthetic),
    accuracy: mean(students.map((s) => s.assessment)),
    readiness: {
      ...summarize(students),
      byRole: byRole.map(([role, group]) => ({ role, ...summarize(group) })),
    },
    skillGaps: [gap("All students", students), ...byRole.map(([role, group]) => gap(role, group))],
    ranks: {
      colleges: leaderboard,
      bands: [myCollege?.top3 ?? 0, myCollege?.top5 ?? 0, myCollege?.total ?? 0],
    },
    scores,
  };
}
export type Insights = ReturnType<typeof buildInsights>;

type Client = SupabaseClient<Database>;
export async function getOrgInsights(db: Client, org: string) {
  const { data, error } = await db.rpc("dashboard_insights", { p_org: org });
  return error || !data ? null : buildInsights(data as Report);
}

export async function getPractice(db: Client) {
  const { data, error } = await db.rpc("dashboard_insights", {});
  return error ? null : (data as Practice | null);
}

export function scoreBins(scores: number[]) {
  const bins = ["0–19", "20–39", "40–59", "60–79", "80–100"].map((range) => ({ range, count: 0 }));
  for (const score of scores) {
    if (score >= 0 && score <= 100) bins[Math.min(4, Math.floor(score / 20))].count++;
  }
  return bins;
}
