import { requireCompanyStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { Dashboard } from "./dashboard";
import type { Talent } from "./talent";

export async function TalentPage({ shortlist = false }: { shortlist?: boolean }) {
  const viewer = await requireCompanyStaff();
  const db = await createClient();
  const { data, error } = await db.rpc("company_talent", { p_company: viewer.company!.id });
  if (error || !data) {
    return <p role="alert">Talent analytics could not load. Refresh to try again.</p>;
  }
  const talent = data as Talent;
  const visible = shortlist ? { ...talent, students: talent.students.filter((s) => s.saved) } : talent;
  return <Dashboard data={visible} shortlist={shortlist} />;
}
