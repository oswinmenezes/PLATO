import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { portfolio } from "@/modules/gamification/discovery";
import { StudentProfile } from "@/components/student-profile-dialog";

export const metadata = { title: "Student profile · PLATO" };

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireAccess({ approved: true });
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const card = await portfolio(await createClient(), viewer, id);
  if (!card) notFound();
  return (
    <div className="mx-auto grid w-full max-w-5xl min-w-0 gap-6">
      <Link
        className="w-fit text-sm text-muted-foreground hover:underline"
        href={viewer.accountType === "student" ? "/student/people" : "/people"}
      >
        ← Discover people
      </Link>
      <StudentProfile key={id} initial={card} fullPage />
    </div>
  );
}
