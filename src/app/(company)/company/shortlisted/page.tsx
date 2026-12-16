import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireCompanyStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Shortlisted Candidates · PLATO" };

export default async function ShortlistedPage() {
  await requireCompanyStaff();
  return (
    <>
      <PageHeader
        title="Shortlisted candidates"
        description="View and manage candidates you have shortlisted for your roles."
      />
      <Card>
        <CardContent className="py-6">
          <p className="text-sm text-muted-foreground">Shortlist functionality coming soon.</p>
        </CardContent>
      </Card>
    </>
  );
}
