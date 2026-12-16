import type { CompanyCandidateInsights, OrgInterviewInsights, OrgMarketInsights, OrgPlacementInsights, PlatoRankInsights, RoleSkillGap, ReadinessInsights, AssessmentInsights } from "./market";

/** Sample data for preview in non-production. Fictional names/values. */

export const DEMO_ORG_MARKET: OrgMarketInsights = {
  sample: true,
  openRoles: 128,
  companiesHiring: 24,
  medianCtcLpa: 10,
  topPayer: "Quantive Capital",
  students: 248,
  skills: [
    { skill: "DSA", roles: 79, avgCtcLpa: 12.5, students: 62 },
    { skill: "SQL", roles: 61, avgCtcLpa: 9.5, students: 54 },
    { skill: "Python", roles: 58, avgCtcLpa: 11, students: 47 },
    { skill: "Java", roles: 45, avgCtcLpa: 10.5, students: 48 },
    { skill: "React", roles: 42, avgCtcLpa: 10, students: 35 },
    { skill: "System Design", roles: 34, avgCtcLpa: 16, students: 12 },
    { skill: "Machine Learning", roles: 28, avgCtcLpa: 14, students: 18 },
    { skill: "Docker / DevOps", roles: 24, avgCtcLpa: 13, students: 9 },
    { skill: "Communication", roles: 52, avgCtcLpa: 8.5, students: 41 },
  ],
  companyPay: [
    { name: "Quantive Capital", sector: "Fintech", openRoles: 6, ctcMinLpa: 18, ctcMaxLpa: 32, skills: ["DSA", "Python", "System Design"] },
    { name: "Northwind Cloud", sector: "SaaS", openRoles: 14, ctcMinLpa: 10, ctcMaxLpa: 18, skills: ["React", "DSA", "Docker / DevOps"] },
    { name: "Acme Systems", sector: "IT Services", openRoles: 22, ctcMinLpa: 5, ctcMaxLpa: 9, skills: ["Java", "SQL", "Communication"] },
    { name: "Pixel Labs", sector: "Product", openRoles: 8, ctcMinLpa: 8, ctcMaxLpa: 14, skills: ["React", "Python", "DSA"] },
    { name: "DataForge", sector: "Data/AI", openRoles: 10, ctcMinLpa: 12, ctcMaxLpa: 22, skills: ["Python", "ML", "SQL"] },
    { name: "GreenStack", sector: "Startup", openRoles: 5, ctcMinLpa: 6, ctcMaxLpa: 12, skills: ["React", "SQL", "Communication"] },
  ],
};

export const DEMO_COMPANY_CANDIDATES: CompanyCandidateInsights = {
  sample: true,
  openRoles: 8,
  applicants: 46,
  students: 1240,
  topCollege: "Demo Institute of Technology",
  yourRoles: [
    { role: "Frontend Engineer", skills: ["React", "DSA", "Communication"], ctcLpa: 11 },
    { role: "Backend Engineer", skills: ["DSA", "SQL", "System Design"], ctcLpa: 13 },
  ],
  skills: [
    { skill: "DSA", roles: 100, avgCtcLpa: 12.5, students: 58 },
    { skill: "React", roles: 60, avgCtcLpa: 10, students: 34 },
    { skill: "SQL", roles: 50, avgCtcLpa: 9.5, students: 52 },
    { skill: "System Design", roles: 45, avgCtcLpa: 16, students: 11 },
    { skill: "Communication", roles: 70, avgCtcLpa: 8.5, students: 44 },
    { skill: "Docker / DevOps", roles: 30, avgCtcLpa: 13, students: 8 },
  ],
  applicantSupply: [
    { skill: "DSA", applicants: 61 },
    { skill: "React", applicants: 48 },
    { skill: "SQL", applicants: 39 },
    { skill: "System Design", applicants: 9 },
    { skill: "Communication", applicants: 57 },
    { skill: "Docker / DevOps", applicants: 13 },
  ],
  rolePay: [
    { role: "Frontend engineer", yourCtcLpa: 11, p25: 6.5, median: 10, p75: 14 },
    { role: "Backend engineer", yourCtcLpa: 13, p25: 7, median: 12, p75: 18 },
    { role: "Data analyst", yourCtcLpa: 8, p25: 5, median: 8.5, p75: 12 },
    { role: "DevOps engineer", yourCtcLpa: 12, p25: 7, median: 13, p75: 19 },
  ],
  colleges: [
    { name: "Demo Institute of Technology", students: 420, matching: 156, ready: 132, avgCgpa: 7.9 },
    { name: "Northview Engineering College", students: 310, matching: 98, ready: 81, avgCgpa: 7.6 },
    { name: "Lakefield College of Engg.", students: 260, matching: 72, ready: 55, avgCgpa: 7.4 },
    { name: "Summit University", students: 190, matching: 64, ready: 59, avgCgpa: 8.1 },
  ],
};

export const DEMO_ORG_INTERVIEWS: OrgInterviewInsights = {
  sample: true,
  students: 248,
  practising: 137,
  sessions: 612,
  avgMinutes: 12.4,
  weekly: [
    { week: "6 Oct", sessions: 31, avgScore: 54 },
    { week: "13 Oct", sessions: 38, avgScore: 55 },
    { week: "20 Oct", sessions: 35, avgScore: 57 },
    { week: "27 Oct", sessions: 44, avgScore: 56 },
    { week: "3 Nov", sessions: 52, avgScore: 59 },
    { week: "10 Nov", sessions: 49, avgScore: 61 },
    { week: "17 Nov", sessions: 63, avgScore: 60 },
    { week: "24 Nov", sessions: 71, avgScore: 63 },
    { week: "1 Dec", sessions: 84, avgScore: 64 },
    { week: "8 Dec", sessions: 79, avgScore: 66 },
  ],
  dimensions: [
    { dimension: "confidence", label: "Voice confidence", yours: 58, platform: 61 },
    { dimension: "vocabulary", label: "Vocabulary", yours: 66, platform: 63 },
    { dimension: "relevance", label: "Relevance", yours: 71, platform: 68 },
    { dimension: "clarity", label: "Clarity", yours: 57, platform: 62 },
    { dimension: "fluency", label: "Fluency", yours: 63, platform: 64 },
  ],
};

export const DEMO_ORG_PLACEMENTS: OrgPlacementInsights = {
  sample: true,
  minGroupSize: 10,
  years: [
    {
      year: 2024, students: 380, placed: 241, meanLpa: 7.8, medianLpa: 6.5, highLpa: 28, lowLpa: 3.2,
      departments: [
        { name: "Computer Science", students: 140, placed: 112, meanLpa: 9.4, medianLpa: 8.2, highLpa: 28, lowLpa: 4 },
        { name: "Information Technology", students: 110, placed: 74, meanLpa: 7.6, medianLpa: 6.8, highLpa: 18, lowLpa: 3.6 },
        { name: "Electronics", students: 80, placed: 38, meanLpa: 5.8, medianLpa: 5.2, highLpa: 12, lowLpa: 3.2 },
        { name: "Mechanical", students: 50, placed: 17, meanLpa: 4.9, medianLpa: 4.5, highLpa: 8, lowLpa: 3.2 },
      ],
    },
    {
      year: 2025, students: 410, placed: 286, meanLpa: 8.6, medianLpa: 7.2, highLpa: 34, lowLpa: 3.5,
      departments: [
        { name: "Computer Science", students: 150, placed: 128, meanLpa: 10.6, medianLpa: 9.1, highLpa: 34, lowLpa: 4.2 },
        { name: "Information Technology", students: 120, placed: 89, meanLpa: 8.1, medianLpa: 7.2, highLpa: 20, lowLpa: 3.8 },
        { name: "Electronics", students: 85, placed: 46, meanLpa: 6.4, medianLpa: 5.8, highLpa: 14, lowLpa: 3.5 },
        { name: "Mechanical", students: 55, placed: 23, meanLpa: 5.2, medianLpa: 4.8, highLpa: 9, lowLpa: 3.5 },
      ],
    },
    {
      year: 2026, inProgress: true, students: 424, placed: 303, meanLpa: 9.2, medianLpa: 7.8, highLpa: 36, lowLpa: 3.6,
      departments: [
        { name: "Computer Science", students: 155, placed: 136, meanLpa: 11.4, medianLpa: 9.8, highLpa: 36, lowLpa: 4.5 },
        { name: "Information Technology", students: 125, placed: 96, meanLpa: 8.8, medianLpa: 7.6, highLpa: 22, lowLpa: 4 },
        { name: "Electronics", students: 90, placed: 49, meanLpa: 6.9, medianLpa: 6.1, highLpa: 15, lowLpa: 3.6 },
        { name: "Mechanical", students: 54, placed: 22, meanLpa: 5.5, medianLpa: 5, highLpa: 10, lowLpa: 3.6 },
      ],
    },
  ],
};

export const DEMO_PLATO_RANKS: PlatoRankInsights = {
  sample: true,
  topN: 1000,
  bands: [
    { label: "Top 1–100", count: 6 },
    { label: "Top 101–500", count: 18 },
    { label: "Top 501–1000", count: 39 },
  ],
  colleges: [
    { college: "Your college (Demo)", top100: 6, top500: 18, top1000: 39, total: 39 },
    { college: "Northview Engineering College", top100: 4, top500: 14, top1000: 31, total: 31 },
    { college: "Summit University", top100: 3, top500: 11, top1000: 24, total: 24 },
    { college: "Lakefield College of Engg.", top100: 2, top500: 8, top1000: 19, total: 19 },
    { college: "Eastern Tech Institute", top100: 1, top500: 6, top1000: 14, total: 14 },
  ],
};

export const DEMO_ROLE_SKILL_GAPS: RoleSkillGap[] = [
  {
    role: "Software Engineer",
    rows: [
      { skill: "DSA", student: 62, requirement: 85 },
      { skill: "SQL", student: 54, requirement: 70 },
      { skill: "System Design", student: 18, requirement: 60 },
      { skill: "Communication", student: 44, requirement: 75 },
      { skill: "Aptitude", student: 58, requirement: 80 },
      { skill: "Projects", student: 36, requirement: 65 },
    ],
  },
  {
    role: "Data Analyst",
    rows: [
      { skill: "SQL", student: 54, requirement: 90 },
      { skill: "Python", student: 47, requirement: 75 },
      { skill: "Statistics", student: 28, requirement: 70 },
      { skill: "Communication", student: 44, requirement: 70 },
      { skill: "Aptitude", student: 58, requirement: 75 },
      { skill: "Projects", student: 36, requirement: 60 },
    ],
  },
  {
    role: "Frontend Engineer",
    rows: [
      { skill: "React", student: 35, requirement: 85 },
      { skill: "DSA", student: 62, requirement: 70 },
      { skill: "System Design", student: 18, requirement: 45 },
      { skill: "Communication", student: 44, requirement: 70 },
      { skill: "Aptitude", student: 58, requirement: 65 },
      { skill: "Projects", student: 36, requirement: 75 },
    ],
  },
];

export const DEMO_READINESS: ReadinessInsights = {
  sample: true,
  total: 248,
  ready: 62,
  nearly: 98,
  needs: 88,
  byRole: [
    { role: "Software Engineer", ready: 22, nearly: 40, needs: 38 },
    { role: "Data Analyst", ready: 18, nearly: 36, needs: 46 },
    { role: "Frontend Engineer", ready: 14, nearly: 32, needs: 54 },
    { role: "DevOps / Cloud", ready: 8, nearly: 20, needs: 72 },
  ],
  factors: ["Verified skills", "Practice consistency", "Assessment scores", "Mock interviews", "Roadmap progress", "Role skill match"],
};

export const DEMO_ASSESSMENT: AssessmentInsights = {
  sample: true,
  pass: 312,
  fail: 148,
  absent: 40,
  scoreBins: [
    { range: "0-10", count: 12 },
    { range: "11-20", count: 28 },
    { range: "21-30", count: 44 },
    { range: "31-40", count: 76 },
    { range: "41-50", count: 98 },
    { range: "51-60", count: 112 },
    { range: "61-70", count: 84 },
    { range: "71-80", count: 56 },
    { range: "81-90", count: 28 },
    { range: "91-100", count: 12 },
  ],
  collegePerformance: [
    { college: "Your college (Demo)", avg: 68, passRate: 74 },
    { college: "Northview Engineering College", avg: 63, passRate: 69 },
    { college: "Summit University", avg: 71, passRate: 78 },
    { college: "Lakefield College of Engg.", avg: 59, passRate: 61 },
    { college: "Eastern Tech Institute", avg: 55, passRate: 57 },
  ],
  topicAccuracy: [
    { topic: "Quantitative Aptitude", accuracy: 72 },
    { topic: "Logical Reasoning", accuracy: 68 },
    { topic: "Verbal Ability", accuracy: 75 },
    { topic: "Data Structures", accuracy: 61 },
    { topic: "SQL / DBMS", accuracy: 66 },
    { topic: "Programming Basics", accuracy: 70 },
  ],
  funnel: [
    { stage: "Applicants", count: 500 },
    { stage: "Assessed", count: 460 },
    { stage: "Qualified", count: 312 },
    { stage: "Shortlisted", count: 124 },
  ],
  leaderboard: [
    { rank: 1, name: "Aarav S.", college: "Your college (Demo)", score: 96 },
    { rank: 2, name: "Diya R.", college: "Summit University", score: 94 },
    { rank: 3, name: "Karthik M.", college: "Northview Engineering College", score: 91 },
    { rank: 4, name: "Sneha P.", college: "Your college (Demo)", score: 89 },
    { rank: 5, name: "Rohan K.", college: "Lakefield College of Engg.", score: 87 },
  ],
};
