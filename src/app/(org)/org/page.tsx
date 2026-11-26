import { ConstructionIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireOrgStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "College dashboard · PLATO" };

export default async function Page() {
  const viewer = await requireOrgStaff();
  return (
    <>
      <PageHeader title={`Welcome, ${viewer.displayName ?? "there"}`} description="Your college is verified." />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ConstructionIcon />
          </EmptyMedia>
          <EmptyTitle>Your dashboard is on its way</EmptyTitle>
          <EmptyDescription>Student onboarding with join codes, verification and readiness analytics will appear here soon.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </>
  );
}
