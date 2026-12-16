import { DEMO_COMPANY_CANDIDATES, DEMO_ORG_INTERVIEWS, DEMO_ORG_MARKET, DEMO_ORG_PLACEMENTS } from "./market-demo";
import type { CompanyCandidateInsights, OrgInterviewInsights, OrgMarketInsights, OrgPlacementInsights } from "./market";

const useDemo = process.env.NODE_ENV !== "production";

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
