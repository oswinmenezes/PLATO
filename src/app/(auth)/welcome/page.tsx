import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationDirectory, getStudentOverview } from "@/modules/student/service";
import { OrganizationStep } from "../../(student)/student/onboarding/organization-step";
import { AuthCardSkeleton } from "../_components/auth-card-skeleton";

export const metadata: Metadata = { title: "Welcome · PLATO" };

/** The last step of student sign-up: are you part of an organization? */
export default function WelcomePage() {
  return (
    <Suspense fallback={<AuthCardSkeleton wide />}>
      <Welcome />
    </Suspense>
  );
}

async function Welcome() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [overview, orgs] = await Promise.all([getStudentOverview(supabase, viewer.userId), getOrganizationDirectory(supabase)]);
  if (overview.details.onboarded) redirect("/student");

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Welcome to PLATO</CardTitle>
        <CardDescription>
          One question: are you part of an organization? Colleges on PLATO verify their students&apos;
          academics with a one-time join code.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OrganizationStep orgs={orgs} linkedTo={overview.college?.name ?? null} />
      </CardContent>
    </Card>
  );
}
