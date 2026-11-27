import { ConstructionIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireCompanyStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Company dashboard · PLATO" };

export default async function Page() {
  const viewer = await requireCompanyStaff();
  return (
    <>
      <PageHeader title={viewer.displayName ? `Welcome, ${viewer.displayName}` : "Welcome"} description="Your company is verified." />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ConstructionIcon />
          </EmptyMedia>
          <EmptyTitle>Your dashboard is on its way</EmptyTitle>
          <EmptyDescription>Job posting, applicants and the talent map will appear here soon.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </>
  );
}
