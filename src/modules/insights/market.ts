/**
 * Job-market and placement insights. Pure types/helpers (safe for client + server).
 * Aggregate only: no individual student is identifiable.
 */

export type SkillDemand = {
  skill: string;
  roles: number; // % of open roles asking for this skill
  avgCtcLpa: number;
  students: number; // % of students who have it (context-specific)
};

export type CompanyPay = {
  name: string;
  sector: string;
  openRoles: number;
  ctcMinLpa: number;
  ctcMaxLpa: number;
  skills: string[];
};

export type RolePay = {
  role: string;
  yourCtcLpa: number | null;
  p25: number;
  median: number;
  p75: number;
};

export type CollegeSkillFit = {
  name: string;
  students: number;
  matching: number; // students matching 3+ top skills
  ready: number; // placement-ready
  avgCgpa: number;
};

export type OrgMarketInsights = {
  sample: boolean;
  openRoles: number;
  companiesHiring: number;
  medianCtcLpa: number;
  topPayer: string;
  students: number;
  skills: SkillDemand[];
  companyPay: CompanyPay[];
};

export type CompanyCandidateInsights = {
  sample: boolean;
  openRoles: number;
  applicants: number;
  students: number;
  topCollege: string;
  yourRoles: { role: string; skills: string[]; ctcLpa: number }[];
  skills: SkillDemand[]; // students/applicants supply vs roles
  applicantSupply: { skill: string; applicants: number }[]; // % of your applicants with skill
  rolePay: RolePay[];
  colleges: CollegeSkillFit[];
};

export type OrgInterviewInsights = {
  sample: boolean;
  students: number;
  practising: number;
  sessions: number;
  avgMinutes: number;
  weekly: { week: string; sessions: number; avgScore: number | null }[];
  dimensions: { dimension: string; label: string; yours: number; platform: number }[];
};

export type PlacementYear = {
  year: number;
  inProgress?: boolean;
  students: number;
  placed: number;
  meanLpa: number;
  medianLpa: number;
  highLpa: number;
  lowLpa: number;
  departments: {
    name: string;
    students: number;
    placed: number;
    meanLpa: number;
    medianLpa: number;
    highLpa: number;
    lowLpa: number;
  }[];
};

export type OrgPlacementInsights = {
  sample: boolean;
  minGroupSize: number;
  years: PlacementYear[];
};

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function skillGaps(skills: SkillDemand[], _openRoles: number, _students: number) {
  return [...skills]
    .map((s) => ({ ...s, demand: s.roles, supply: s.students, gap: s.roles - s.students }))
    .sort((a, b) => b.gap - a.gap);
}

export function skillMatchScore(skills: SkillDemand[], _openRoles: number, _students: number): number {
  if (skills.length === 0) return 0;
  const total = skills.reduce((sum, s) => {
    const coverage = s.roles <= 0 ? 1 : Math.min(1, s.students / s.roles);
    return sum + coverage;
  }, 0);
  return Math.round((total / skills.length) * 100);
}

export function payDelta(row: RolePay): number | null {
  if (row.yourCtcLpa == null || row.median <= 0) return null;
  return Math.round(((row.yourCtcLpa - row.median) / row.median) * 100);
}

export type PlatoRankInsights = {
  sample: boolean;
  topN: number;
  bands: { label: string; count: number }[];
  colleges: { college: string; top100: number; top500: number; top1000: number; total: number }[];
};

export type RoleSkillGap = {
  role: string;
  rows: { skill: string; student: number; requirement: number }[];
};

export type ReadinessInsights = {
  sample: boolean;
  total: number;
  ready: number;
  nearly: number;
  needs: number;
  byRole: { role: string; ready: number; nearly: number; needs: number }[];
  factors: string[];
};

export type AssessmentInsights = {
  sample: boolean;
  pass: number;
  fail: number;
  absent: number;
  scoreBins: { range: string; count: number }[];
  collegePerformance: { college: string; avg: number; passRate: number }[];
  topicAccuracy: { topic: string; accuracy: number }[];
  funnel: { stage: string; count: number }[];
  leaderboard: { rank: number; name: string; college: string; score: number }[];
};
