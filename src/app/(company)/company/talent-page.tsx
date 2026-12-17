import { requireCompanyStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { Dashboard } from "./dashboard";
import { resolveTalent } from "./sample-talent";
import type { Talent } from "./talent";

export async function TalentPage({ shortlist = false }: { shortlist?: boolean }) {
  const viewer = await requireCompanyStaff();
  const db = await createClient();
  const { data, error } = await db.rpc("company_talent", { p_company: viewer.company!.id });
  const { data: talent, preview } = resolveTalent(error ? null : (data as Talent | null));
  const visible =
    shortlist && !preview ? { ...talent, students: talent.students.filter((s) => s.saved) } : talent;
  return (
    <Dashboard
      key={preview ? "preview" : "live"}
      data={visible}
      preview={preview}
      shortlist={shortlist}
    />
  );
}
