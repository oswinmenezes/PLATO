"use server";

import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { searchStudents, type StudentResult } from "@/modules/gamification/service";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

/** Search the student directory. Hidden students are filtered out by the board query. */
export async function searchStudentsAction(query: string): Promise<StudentResult[]> {
  const viewer = await asStudent();
  return searchStudents(await createClient(), viewer.userId, query);
}
