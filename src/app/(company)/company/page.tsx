import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { CompanyCandidateSection } from "@/components/market-insights";
import { requireCompanyStaff } from "@/lib/auth/guards";
import { getCompanyCandidateInsights } from "@/modules/insights/service";

export const metadata: Metadata = { title: "Company dashboard · PLATO" };

export default async function Page() {
  const viewer = await requireCompanyStaff();
  const candidates = await getCompanyCandidateInsights(viewer.company!.id);
  return (
    <>
      <PageHeader
        title={viewer.displayName ? `Welcome, ${viewer.displayName}` : "Welcome"}
        description="Insights to help you find and shortlist the right candidates."
      />
      <CompanyCandidateSection data={candidates} />
    </>
  );
}
