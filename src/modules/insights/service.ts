import { DEMO_COMPANY_CANDIDATES, DEMO_ORG_INTERVIEWS, DEMO_ORG_MARKET, DEMO_ORG_PLACEMENTS, DEMO_PLATO_RANKS, DEMO_ROLE_SKILL_GAPS, DEMO_READINESS, DEMO_ASSESSMENT } from "./market-demo";
import type { CompanyCandidateInsights, OrgInterviewInsights, OrgMarketInsights, OrgPlacementInsights, PlatoRankInsights, RoleSkillGap, ReadinessInsights, AssessmentInsights } from "./market";

const useDemo = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_DEMO_INSIGHTS !== "0";

export async function getOrgMarketInsights(_orgId: string): Promise<OrgMarketInsights | null> {
  return useDemo ? DEMO_ORG_MARKET : null;
}

export async function getCompanyCandidateInsights(_companyId: string): Promise<CompanyCandidateInsights | null> {
  return useDemo ? DEMO_COMPANY_CANDIDATES : null;
}

export async function getOrgInterviewInsights(_orgId: string): Promise<OrgInterviewInsights | null> {
  return useDemo ? DEMO_ORG_INTERVIEWS : null;
}

export async function getOrgPlacementInsights(_orgId: string): Promise<OrgPlacementInsights | null> {
  return useDemo ? DEMO_ORG_PLACEMENTS : null;
}

export async function getPlatoRankInsights(_orgId: string): Promise<PlatoRankInsights | null> {
  return useDemo ? DEMO_PLATO_RANKS : null;
}

export async function getRoleSkillGaps(_orgId: string): Promise<RoleSkillGap[] | null> {
  return useDemo ? DEMO_ROLE_SKILL_GAPS : null;
}

export async function getReadinessInsights(_orgId: string): Promise<ReadinessInsights | null> {
  return useDemo ? DEMO_READINESS : null;
}

export async function getAssessmentInsights(_orgId?: string): Promise<AssessmentInsights | null> {
  return useDemo ? DEMO_ASSESSMENT : null;
}
