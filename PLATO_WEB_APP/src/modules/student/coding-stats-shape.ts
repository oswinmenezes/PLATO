import { PROJECT_CATEGORIES, type ProjectCategory } from "./coding-stats";
import type { Calendar, GitHubStats, LeetCodeStats, Platform } from "./coding-profiles";

/** Stored stats are JSON from an external site, so treat every field as untrusted. */

const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const number = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const counts = (value: unknown) => {
  const source = object(value) ?? {};
  return {
    all: number(source.all),
    easy: number(source.easy),
    medium: number(source.medium),
    hard: number(source.hard),
  };
};

const calendar = (value: unknown): Calendar | undefined => {
  const source = object(value);
  if (!source) return undefined;
  const out: Calendar = {};
  for (const [day, count] of Object.entries(source)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) out[day] = number(count);
  }
  return out;
};

function github(value: unknown): GitHubStats {
  const source = object(value) ?? {};
  const cal = calendar(source.calendar);
  const languages = Array.isArray(source.languages)
    ? source.languages.flatMap((item) => {
        const language = object(item);
        if (!language || typeof language.name !== "string") return [];
        return [{ name: language.name, repos: number(language.repos), stars: number(language.stars) }];
      })
    : [];
  const projects = Array.isArray(source.projects)
    ? source.projects.flatMap((item) => {
        const project = object(item);
        if (!project || typeof project.name !== "string" || typeof project.url !== "string") return [];
        const category: ProjectCategory = PROJECT_CATEGORIES.includes(project.category as ProjectCategory)
          ? (project.category as ProjectCategory)
          : "Other";
        return [{
          name: project.name,
          description: typeof project.description === "string" ? project.description : null,
          language: typeof project.language === "string" ? project.language : null,
          stars: number(project.stars),
          url: project.url,
          topics: Array.isArray(project.topics) ? project.topics.filter((t): t is string => typeof t === "string").slice(0, 6) : [],
          updatedAt: typeof project.updatedAt === "string" ? project.updatedAt : null,
          category,
        }];
      })
    : undefined;

  return {
    repos: number(source.repos),
    followers: number(source.followers),
    stars: number(source.stars),
    languages,
    ...(projects ? { projects } : {}),
    ...(cal ? { calendar: cal } : {}),
    ...(typeof source.contributions === "number" ? { contributions: source.contributions } : {}),
  };
}

function leetcode(value: unknown): LeetCodeStats {
  const source = object(value) ?? {};
  const contest = object(source.contest);
  const cal = calendar(source.calendar);
  return {
    solved: counts(source.solved),
    ...(source.totals ? { totals: counts(source.totals) } : {}),
    ranking: typeof source.ranking === "number" ? source.ranking : null,
    contest: contest ? { rating: number(contest.rating), attended: number(contest.attended) } : null,
    ...(cal ? { calendar: cal } : {}),
    ...(typeof source.streak === "number" ? { streak: source.streak } : {}),
    ...(typeof source.activeDays === "number" ? { activeDays: source.activeDays } : {}),
  };
}

/** Returns a render-safe stats object, even for older or incomplete stored JSON. */
export function normalizeCodingStats(
  platform: Platform,
  raw: unknown,
): LeetCodeStats | GitHubStats | null {
  if (!object(raw)) return null;
  return platform === "leetcode" ? leetcode(raw) : github(raw);
}
