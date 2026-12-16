/** Pure helpers for coding-profile stats. Safe to import from client or server code. */

export type GitHubContributionDay = { date: string; count: number };

export type ParsedContributions = {
  /** Daily counts keyed by YYYY-MM-DD. */
  calendar: Record<string, number>;
  total: number;
};

/** Turn a contribution-day feed into the shape used by the activity heatmap. */
export function parseGitHubContributions(days: GitHubContributionDay[]): ParsedContributions {
  const calendar: Record<string, number> = {};
  let total = 0;
  for (const day of days) {
    const count = Math.floor(Number(day?.count ?? 0));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day?.date ?? "") || !Number.isFinite(count) || count <= 0) continue;
    calendar[day.date] = (calendar[day.date] ?? 0) + count;
    total += count;
  }
  return { calendar, total };
}

export const PROJECT_CATEGORIES = ["Web", "Data & ML", "Mobile", "DevOps", "Systems", "Games", "Other"] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

/**
 * Best-effort grouping from a repo's name, description, topics and language.
 * Topics are the strongest signal; the language is the final fallback.
 */
export function classifyProject({
  name,
  description,
  language,
  topics,
}: {
  name: string;
  description: string | null;
  language: string | null;
  topics: string[];
}): ProjectCategory {
  const text = [name, description ?? "", ...topics].join(" ").toLowerCase();
  const has = (words: string[]) => words.some((word) => text.includes(word));

  if (has(["machine-learning", "deep-learning", "data-science", "tensorflow", "pytorch", "jupyter", "pandas", "numpy", "llm", "computer-vision", "nlp", "data-visualization", "ai-agent"])) return "Data & ML";
  if (has(["kubernetes", "docker", "terraform", "ansible", "ci-cd", "github-actions", "devops", "infrastructure", "prometheus", "helm"])) return "DevOps";
  if (has(["react-native", "react native", "flutter", "android", "ios app", "mobile-app", "native app", "swiftui"])) return "Mobile";
  if (has(["unity", "godot", "game-dev", "game-development", "pygame", "three.js"])) return "Games";
  if (has(["react", "next.js", "nextjs", "vue", "angular", "svelte", "frontend", "front-end", "web-app", "website", "tailwind", "express", "django", "flask", "spring-boot", "portfolio"])) return "Web";
  if (has(["compiler", "operating-system", "kernel", "systems", "embedded", "redis", "database", "interpreter"])) return "Systems";

  const lang = (language ?? "").toLowerCase();
  if (["python", "jupyter notebook", "r"].includes(lang)) return "Data & ML";
  if (["javascript", "typescript", "php", "html", "css"].includes(lang)) return "Web";
  if (["swift", "kotlin", "dart", "objective-c"].includes(lang)) return "Mobile";
  if (["go", "rust", "c", "c++", "cpp"].includes(lang)) return "Systems";
  return "Other";
}
