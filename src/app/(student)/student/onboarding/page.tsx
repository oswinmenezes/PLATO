import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationDirectory, getStudentOverview } from "@/modules/student/service";
import { OnboardingForm } from "./onboarding-form";
import { OrganizationStep } from "./organization-step";

export const metadata: Metadata = { title: "Get started · PLATO" };

export default async function OnboardingPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [overview, orgs] = await Promise.all([getStudentOverview(supabase, viewer.userId), getOrganizationDirectory(supabase)]);

  return (
    <>
      <PageHeader
        title="Let's set up your prep"
        description="A few quick questions. You can change these any time from your profile."
      />
      <Card>
        <CardHeader>
          <CardTitle>1. Are you part of an organization?</CardTitle>
          <CardDescription>Colleges on PLATO verify their students&apos; academics with a one-time join code.</CardDescription>
        </CardHeader>
        <CardContent>
          <OrganizationStep orgs={orgs} linkedTo={overview.college?.name ?? null} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>2. Your goals</CardTitle>
        </CardHeader>
        <CardContent>
          <OnboardingForm defaultDomains={overview.details.domains} />
        </CardContent>
      </Card>
    </>
  );
}
