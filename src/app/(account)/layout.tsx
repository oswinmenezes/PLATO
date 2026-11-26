import { Suspense } from "react";
import { DashboardShell, DashboardSkeleton } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/auth/guards";

/** Pages every signed-in account shares (notifications, settings), in their own dashboard shell. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Guarded>{children}</Guarded>
    </Suspense>
  );
}

async function Guarded({ children }: { children: React.ReactNode }) {
  const viewer = await requireUser();
  return <DashboardShell viewer={viewer}>{children}</DashboardShell>;
}
