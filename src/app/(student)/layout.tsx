import { Suspense } from "react";
import { DashboardShell, DashboardSkeleton } from "@/components/dashboard-shell";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { isOnboarded } from "@/modules/student/service";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Guarded>{children}</Guarded>
    </Suspense>
  );
}

/** UX guard only: RLS enforces the same rules in the database. */
async function Guarded({ children }: { children: React.ReactNode }) {
  const viewer = await requireStudent();
  // Finish sign-up first: every student page waits for onboarding.
  if (!(await isOnboarded(await createClient(), viewer.userId))) redirect("/welcome");
  return <DashboardShell viewer={viewer}>{children}</DashboardShell>;
}
