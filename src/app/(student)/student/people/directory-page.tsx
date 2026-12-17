import { Suspense } from "react";
import { PageHeader, PageSkeleton } from "@/components/dashboard-shell";
import { requireAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { directory } from "@/modules/gamification/discovery";
import { PeopleBrowser } from "./people-browser";

export function DirectoryPage({ staff = false }: { staff?: boolean }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DirectoryContents staff={staff} />
    </Suspense>
  );
}

async function DirectoryContents({ staff }: { staff: boolean }) {
  const viewer = await requireAccess({
    approved: true,
    accountTypes: staff ? ["org_staff", "company_staff", "platform_admin"] : ["student"],
  });
  const initial = await directory(await createClient(), viewer, "");
  return (
    <>
      <PageHeader
        title="Discover people"
        description={
          viewer.accountType === "company_staff"
            ? "Explore students who have enabled recruiter discovery."
            : "Search student profiles by name to explore coding activity, projects and PLATO achievements."
        }
      />
      {initial ? (
        <PeopleBrowser initial={initial} canFollow={viewer.accountType === "student"} />
      ) : (
        <p role="alert">The student directory is unavailable. Please try again later.</p>
      )}
    </>
  );
}
