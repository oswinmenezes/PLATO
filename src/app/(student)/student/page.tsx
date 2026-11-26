import { ConstructionIcon, UserRoundIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { isOnboarded } from "@/modules/student/service";

export const metadata: Metadata = { title: "Student dashboard · PLATO" };

export default async function Page() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  if (!(await isOnboarded(supabase, viewer.userId))) redirect("/student/onboarding");

  return (
    <>
      <PageHeader title={`Welcome, ${viewer.displayName ?? "there"}`} description="Your placement prep starts here." />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ConstructionIcon />
          </EmptyMedia>
          <EmptyTitle>Your dashboard is on its way</EmptyTitle>
          <EmptyDescription>
            Today&apos;s work, jobs, XP and streaks will appear here soon. Meanwhile, complete your
            profile and get your academics verified so you can apply to jobs.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/student/profile">
              <UserRoundIcon />
              Go to my profile
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    </>
  );
}
