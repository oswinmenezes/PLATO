import { levelForXp } from "./levels";
import type { Portfolio } from "./discovery";
import type { Calendar, GitHubProject } from "@/modules/student/coding-profiles";

function calendar(end: string, seed: number): Calendar {
  const days: Calendar = {};
  for (let i = 0; i < 365; i++) {
    seed = (seed * 16807) % 2147483647;
    const date = new Date(Date.parse(end) - i * 86400000);
    const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
    if (seed % 100 < (weekend ? 34 : 66)) days[date.toISOString().slice(0, 10)] = 1 + (seed % 9);
  }
  return days;
}

const projects: GitHubProject[] = [
  {
    name: "campus-connect",
    description: "A campus event calendar with club pages, RSVPs and waitlists.",
    language: "TypeScript",
    stars: 48,
    category: "Web",
  },
  {
    name: "query-lens",
    description: "An interactive explorer for PostgreSQL query plans and index usage.",
    language: "Python",
    stars: 27,
    category: "Data & ML",
  },
  {
    name: "pocket-revision",
    description: "Offline flashcards that schedule practice based on missed questions.",
    language: "Kotlin",
    stars: 19,
    category: "Mobile",
  },
  {
    name: "tiny-queue",
    description: "A background job queue with retries and a live worker dashboard.",
    language: "Go",
    stars: 12,
    category: "Systems",
  },
].map((project) => ({
  ...project,
  category: project.category as GitHubProject["category"],
  topics: [],
  updatedAt: null,
  url: "",
}));

export const sampleStudents = [
  {
    slug: "ananya",
    name: "Ananya Rao",
    xp: 7240,
    rank: 18,
    streak: 24,
    skills: ["Python", "SQL", "React"],
    seed: 57,
    easy: 163,
    medium: 214,
    hard: 51,
    rating: 1824,
    attended: 31,
    ranking: 24736,
    projectIds: [0, 1, 2, 3],
  },
  {
    slug: "rohan",
    name: "Rohan Mehta",
    xp: 9870,
    rank: 6,
    streak: 42,
    skills: ["Go", "Python", "Docker"],
    seed: 91,
    easy: 205,
    medium: 360,
    hard: 96,
    rating: 2078,
    attended: 57,
    ranking: 8934,
    projectIds: [3, 1],
  },
  {
    slug: "neha",
    name: "Neha Iyer",
    xp: 4850,
    rank: 53,
    streak: 9,
    skills: ["Kotlin", "TypeScript", "React"],
    seed: 123,
    easy: 106,
    medium: 87,
    hard: 13,
    rating: 1512,
    attended: 12,
    ranking: 128490,
    projectIds: [2, 0],
  },
];

export function samplePortfolio(today: string, student = sampleStudents[0]): Portfolio {
  const { seed, easy, medium, hard, ranking, rating, attended, streak, xp, rank } = student;
  const contributions = calendar(today, seed);
  const submissions = calendar(today, seed + 75);
  for (let i = 0; i <= streak; i++) {
    const key = new Date(Date.parse(today) - i * 86400000).toISOString().slice(0, 10);
    if (i === streak) delete submissions[key];
    else submissions[key] ??= 1;
  }
  const featured = student.projectIds.map((i) => projects[i]);
  const languages = featured.map((p, i) => ({
    name: p.language!,
    repos: [14, 10, 5, 3][i],
    stars: p.stars,
  }));
  return {
    user_id: "sample-" + student.slug,
    display_name: student.name,
    today,
    level: levelForXp(xp),
    xp,
    rank,
    current_streak: streak,
    longest_streak: streak + 44,
    followers: 160 + streak,
    followingCount: 48 + streak,
    is_me: false,
    following: false,
    canFollow: false,
    activeDays: { 0: 17, 1: 39, 2: 34, 3: 46, 4: 32, 5: 29, 6: 22 },
    badges: [
      { badge: "first_contest", earned_on: "2025-10-01" },
      { badge: "streak_7", earned_on: "2025-10-07" },
      { badge: "level_5", earned_on: "2025-10-11" },
      { badge: "podium", earned_on: "2025-10-24" },
      { badge: "streak_30", earned_on: "2025-10-30" },
      { badge: "contest_5", earned_on: "2025-11-06" },
      { badge: "level_10", earned_on: "2026-03-12" },
    ],
    skills: student.skills,
    codingRanks: { dsa: rank + 14, github_contributions: rank + 3, github_stars: rank + 8 },
    github: {
      handle: "",
      fetchedAt: null,
      stats: {
        repos: languages.reduce((sum, l) => sum + l.repos, 0),
        followers: 72 + streak,
        stars: languages.reduce((sum, l) => sum + l.stars, 0),
        calendar: contributions,
        contributions: Object.values(contributions).reduce((a, b) => a + b, 0),
        languages,
        projects: featured,
      },
    },
    leetcode: {
      handle: "",
      fetchedAt: null,
      stats: {
        solved: { easy, medium, hard, all: easy + medium + hard },
        totals: { easy: 886, medium: 1904, hard: 850, all: 3640 },
        ranking,
        contest: { rating, attended },
        calendar: submissions,
        streak,
        activeDays: Object.keys(submissions).length,
      },
    },
  };
}
