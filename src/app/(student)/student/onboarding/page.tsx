import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getStudentOverview } from "@/modules/student/service";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Get started · PLATO" };

export default async function OnboardingPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const overview = await getStudentOverview(supabase, viewer.userId);

  return (
    <>
      <PageHeader
        title="Let's set up your prep"
        description="Two quick questions. You can change these any time from your profile."
      />
      <Card>
        <CardContent>
          <OnboardingForm defaultDomains={overview.details.domains} />
        </CardContent>
      </Card>
    </>
  );
}
