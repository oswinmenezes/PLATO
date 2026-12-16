import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { searchStudents } from "@/modules/gamification/service";
import { PeopleBrowser } from "./people-browser";

export const metadata: Metadata = { title: "Discover people · PLATO" };

export default async function PeoplePage() {
  const viewer = await requireStudent();
  const initial = await searchStudents(await createClient(), viewer.userId, "");

  return (
    <>
      <PageHeader
        title="Discover people"
        description="Search students, open their profile, follow them and compare rankings and badges."
      />
      <PeopleBrowser initial={initial} />
    </>
  );
}
