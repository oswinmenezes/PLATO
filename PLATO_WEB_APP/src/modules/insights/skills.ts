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
export type Metric = number | null;
export const round = (n: number) => Math.round(n * 10) / 10;
export function mean(values: Metric[]) {
  const known = values.filter((n) => n !== null);
  return known.length ? round(known.reduce((a, b) => a + b, 0) / known.length) : null;
}
export function readiness(s: { skills: Metric[] }, targets: number[]) {
  const coverage = s.skills.filter((n) => n !== null).length;
  const match =
    coverage < 4
      ? null
      : mean(s.skills.map((n, i) => (n === null ? null : Math.min(100, (100 * n) / targets[i]))));
  const stage = match === null ? 3 : match >= 90 ? 0 : match >= 70 ? 1 : 2;
  return { match, stage };
}
