import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

export const secret = () => randomBytes(24).toString("hex");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function desktopExam(op: "issue" | "redeem" | "start" | "save" | "submit", token: string, payload: Json) {
  const { data, error } = await createAdminClient().rpc("desktop_exam", { op, credential: digest(token), payload });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "Assessment service unavailable. Please try again." };
  }
  return data;
}
