"use server";

import { refresh } from "next/cache";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function companyId() {
  const viewer = await assertAccess({ accountTypes: ["company_staff"], approved: true });
  return viewer.company!.id;
}

export async function saveTalent(student: string, save: boolean) {
  const id = await companyId();
  const { error } = await (
    await createClient()
  ).rpc("save_talent", {
    p_company: id,
    p_student: student,
    p_save: save,
  });
  if (!error) refresh();
  return !error;
}

export async function saveTargets(targets: number[]) {
  const id = await companyId();
  const { error } = await (
    await createClient()
  ).rpc("save_industry_targets", {
    p_company: id,
    p_targets: targets,
  });
  if (!error) refresh();
  return !error;
}
