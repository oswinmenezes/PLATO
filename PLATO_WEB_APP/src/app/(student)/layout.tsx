import { Suspense } from "react";
import { DashboardShell, DashboardSkeleton } from "@/components/dashboard-shell";
import { requireOnboardedStudent } from "./student-access";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Guarded>{children}</Guarded>
    </Suspense>
  );
}

/** UX guard only: RLS enforces the same rules in the database. */
async function Guarded({ children }: { children: React.ReactNode }) {
  const { viewer } = await requireOnboardedStudent();
  return <DashboardShell viewer={viewer}>{children}</DashboardShell>;
}
