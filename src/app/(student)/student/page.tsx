import { ConstructionIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireStudent } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Student dashboard · PLATO" };

export default async function Page() {
  const viewer = await requireStudent();
  return (
    <>
      <PageHeader title={`Welcome, ${viewer.displayName ?? "there"}`} description="Your placement prep starts here." />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ConstructionIcon />
          </EmptyMedia>
          <EmptyTitle>Your dashboard is on its way</EmptyTitle>
          <EmptyDescription>Your profile, jobs, today&apos;s work, XP and streaks will appear here soon.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </>
  );
}
