import Link from "next/link";
import { sampleStudents } from "@/modules/gamification/sample-portfolio";
import { PageHeader } from "@/components/dashboard-shell";
import { requireAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { directory } from "@/modules/gamification/discovery";
import { PeopleBrowser } from "./people-browser";

export async function DirectoryPage({ staff = false }: { staff?: boolean }) {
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
      <section className="flex flex-wrap items-center gap-3 rounded-xl border p-4 text-sm">
        <h2 className="mr-2 font-medium">Fictional profiles</h2>
        {sampleStudents.map((student) => (
          <Link
            className="rounded-full border px-3 py-1.5 hover:bg-muted"
            key={student.slug}
            href={"/profile-preview?student=" + student.slug}
          >
            {student.name}
          </Link>
        ))}
        <Link className="sm:ml-auto underline underline-offset-4" href="/profile-preview?view=connected">
          Preview connected accounts
        </Link>
      </section>
      {initial ? (
        <PeopleBrowser initial={initial} canFollow={viewer.accountType === "student"} />
      ) : (
        <p role="alert">Live profiles are unavailable. You can explore the sample profiles above.</p>
      )}
    </>
  );
}
