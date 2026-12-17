import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { StudentProfile } from "@/components/student-profile-dialog";
import { CodingProfiles } from "@/app/(student)/student/profile/coding-profiles";
import { samplePortfolio, sampleStudents } from "@/modules/gamification/sample-portfolio";

export const metadata = { title: "Sample student profiles · PLATO", robots: { index: false } };
type Props = { searchParams: Promise<{ student?: string; view?: string }> };

export default function PreviewPage(props: Props) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-5 py-8 sm:px-8">
        <Suspense fallback={<p>Loading sample profile…</p>}>
          <Preview {...props} />
        </Suspense>
      </main>
    </>
  );
}

async function Preview({ searchParams }: Props) {
  const params = await searchParams;
  await connection();
  const student = sampleStudents.find((s) => s.slug === params.student) ?? sampleStudents[0];
  const connected = params.view === "connected";
  const today = new Date().toISOString().slice(0, 10);
  const card = samplePortfolio(today, student);
  return (
    <>
      <header className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Profile preview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            These students, accounts and projects are fictional. This preview is read-only.
          </p>
        </div>
        <nav aria-label="Sample students" className="flex flex-wrap gap-2 text-sm">
          {sampleStudents.map((s) => (
            <Link
              key={s.slug}
              href={"/profile-preview?student=" + s.slug + (connected ? "&view=connected" : "")}
              aria-current={s === student ? "page" : undefined}
              className="rounded-full border px-3 py-1.5 hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {s.name}
            </Link>
          ))}
        </nav>
        <nav className="flex gap-5 border-b text-sm font-medium" aria-label="Preview mode">
          {["Student profile", "Connected accounts"].map((label, i) => (
            <Link
              key={label}
              href={"/profile-preview?student=" + student.slug + (i ? "&view=connected" : "")}
              aria-current={connected === Boolean(i) ? "page" : undefined}
              className="border-b-2 border-transparent pb-3 text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>
      {connected ? (
        <CodingProfiles
          preview
          tz="UTC"
          profiles={(["leetcode", "github"] as const).map((platform) => ({
            platform,
            handle: student.slug + "-demo",
            token: "",
            verifiedAt: today,
            fetchedAt: today,
            stats: card[platform]?.stats ?? null,
          }))}
        />
      ) : (
        <StudentProfile key={student.slug} initial={card} fullPage />
      )}
    </>
  );
}
