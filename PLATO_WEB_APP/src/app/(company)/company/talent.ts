export const skills = [
  "DSA",
  "Development",
  "Aptitude",
  "Technical fundamentals",
  "Communication",
  "Problem-solving",
];
export const defaults = [80, 75, 75, 80, 70, 80];
export const roles = [
  ["software-engineering", "Software Engineering"],
  ["ai-ml-engineer", "AI/ML Engineering"],
  ["cloud-engineer", "Cloud Engineering"],
  ["devops-engineer", "DevOps Engineering"],
];
export const stages = ["Job-ready", "Nearly ready", "Underprepared", "Insufficiently assessed"];
export type Metric = number | null;
export type Student = {
  id: string;
  name: string;
  collegeId: string | null;
  college: string | null;
  role: string | null;
  rank: Metric;
  leetcode: Metric;
  github: Metric;
  assessment: Metric;
  mock: Metric;
  skills: Metric[];
  badges: string[];
  saved: boolean;
};
export type Talent = { students: Student[]; targets: number[] | null };
export const fmt = (n: Metric, unit = "") => (n === null ? "—" : n.toLocaleString("en-US") + unit);
export const round = (n: number) => Math.round(n * 10) / 10;
export function mean(values: Metric[]) {
  const known = values.filter((n) => n !== null);
  return known.length ? round(known.reduce((a, b) => a + b, 0) / known.length) : null;
}
export function evaluate(s: Student, targets: number[]) {
  const score = mean(s.skills);
  const coverage = s.skills.filter((n) => n !== null).length;
  const match =
    coverage < 4
      ? null
      : mean(s.skills.map((n, i) => (n === null ? null : Math.min(100, (100 * n) / targets[i]))));
  const stage = match === null ? 3 : match >= 90 ? 0 : match >= 70 ? 1 : 2;
  const performance =
    score === null || s.assessment === null
      ? null
      : round(score * 0.5 + s.assessment * 0.4 + Math.min(5, s.badges.length) * 2);
  return { ...s, score, match, stage, performance };
}
export type Candidate = ReturnType<typeof evaluate>;
export function counts(rows: Candidate[]) {
  const totals = [0, 0, 0, 0];
  for (const row of rows) totals[row.stage]++;
  return totals;
}
export const ranked = (s: Candidate, limit: number) => s.rank !== null && s.rank <= limit;
export function colleges(rows: Candidate[]) {
  const groups = new Map<string, Candidate[]>();
  for (const s of rows) {
    if (!s.collegeId) continue;
    if (!groups.has(s.collegeId)) groups.set(s.collegeId, []);
    groups.get(s.collegeId)!.push(s);
  }
  return [...groups.values()]
    .filter((group) => group.length >= 5)
    .map((group) => {
      const totals = counts(group);
      const average = (get: (s: Candidate) => Metric) => mean(group.map(get));
      const performance = average((s) => s.performance);
      return {
        name: group[0].college!,
        performance,
        totals,
        ready: totals[0],
        rate: round((100 * totals[0]) / group.length),
        top: [100, 500, 1000].map((limit) => group.filter((s) => ranked(s, limit)).length),
        metrics: [
          average((s) => s.leetcode),
          average((s) => s.github),
          average((s) => s.skills[2]),
          average((s) => s.skills[3]),
          average((s) => s.mock),
          average((s) => s.rank),
          average((s) => s.score),
        ],
      };
    })
    .sort((a, b) => (b.performance ?? -1) - (a.performance ?? -1));
}
export type College = ReturnType<typeof colleges>[number];
