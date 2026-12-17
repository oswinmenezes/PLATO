/**
 * Board and metric names shared by the server service and the client controls.
 * Keep this file free of server-only imports: the tabs and the board list use it.
 */
export const BOARDS = ["overall", "weekly", "org", "following"] as const;
export type Board = (typeof BOARDS)[number];

export const METRICS = [
  "xp",
  "current_streak",
  "longest_streak",
  "dsa",
  "github_contributions",
  "github_stars",
] as const;
export type Metric = (typeof METRICS)[number];

export const CODING_METRICS = ["dsa", "github_contributions", "github_stars"] as const;
export type CodingMetric = (typeof CODING_METRICS)[number];

export const BOARD_LABELS: Record<Board, string> = {
  overall: "Overall",
  weekly: "This week",
  org: "My college",
  following: "Following",
};

export const METRIC_LABELS: Record<Metric, string> = {
  xp: "XP",
  current_streak: "Current streak",
  longest_streak: "Longest streak",
  dsa: "DSA solved",
  github_contributions: "GitHub contributions",
  github_stars: "GitHub stars",
};

export const METRIC_UNITS: Record<Metric, string> = {
  xp: "XP",
  current_streak: "days",
  longest_streak: "days",
  dsa: "solved",
  github_contributions: "contributions",
  github_stars: "stars",
};

export function isCodingMetric(metric: Metric): metric is CodingMetric {
  return (CODING_METRICS as readonly string[]).includes(metric);
}
