import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export type SkillBadgeStatus = "none" | "applied" | "scheduled" | "passed" | "failed";

export type SkillBadge = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  roadmapSlug: string | null;
  roadmapTitle: string | null;
  topics: { id: string; name: string; passed: boolean }[];
  questionCount: number;
  minutes: number;
  passPercent: number;
  status: SkillBadgeStatus;
  applicationId: string | null;
  appliedAt: string | null;
};

/** Skill badge catalogue with the student's readiness and application state. */
export async function listSkillBadges(supabase: Client, userId: string): Promise<SkillBadge[]> {
  const [{ data: badges }, { data: apps }, { data: passed }, { data: topics }, { data: roadmaps }] = await Promise.all([
    supabase.from("skill_badges").select("*").eq("is_active", true).order("sort"),
    supabase
      .from("skill_badge_applications")
      .select("id, badge_slug, status, applied_at")
      .eq("student_id", userId)
      .neq("status", "withdrawn")
      .order("applied_at", { ascending: false }),
    supabase.from("topic_check_attempts").select("topic_id").eq("student_id", userId).eq("passed", true),
    supabase.from("topics").select("id, name"),
    supabase.from("roadmaps").select("slug, title"),
  ]);
  const passedTopics = new Set((passed ?? []).map((p) => p.topic_id));
  const names = new Map((topics ?? []).map((t) => [t.id, t.name]));
  const roadmapTitles = new Map((roadmaps ?? []).map((r) => [r.slug, r.title]));
  const latest = new Map<string, { id: string; status: string; applied_at: string }>();
  for (const a of apps ?? []) if (!latest.has(a.badge_slug)) latest.set(a.badge_slug, a);

  return (badges ?? []).map((b) => {
    const app = latest.get(b.slug);
    return {
      slug: b.slug,
      name: b.name,
      description: b.description,
      icon: b.icon,
      roadmapSlug: b.roadmap_slug,
      roadmapTitle: b.roadmap_slug ? (roadmapTitles.get(b.roadmap_slug) ?? null) : null,
      topics: b.topic_ids.map((id) => ({ id, name: names.get(id) ?? id, passed: passedTopics.has(id) })),
      questionCount: b.question_count,
      minutes: b.minutes,
      passPercent: b.pass_percent,
      status: (app?.status as SkillBadgeStatus | undefined) ?? "none",
      applicationId: app?.id ?? null,
      appliedAt: app?.applied_at ?? null,
    };
  });
}

export async function applyForSkillBadge(supabase: Client, userId: string, slug: string): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.from("skill_badge_applications").insert({ student_id: userId, badge_slug: slug });
  if (error?.code === "23505") return { ok: false, message: "You've already applied for this badge." };
  if (error) return { ok: false, message: "Could not apply. Please try again." };
  return { ok: true, message: "Applied. We'll notify you when your test opens in the Plato Test App." };
}

export async function withdrawSkillBadge(supabase: Client, userId: string, applicationId: string): Promise<boolean> {
  const { error, count } = await supabase
    .from("skill_badge_applications")
    .update({ status: "withdrawn" }, { count: "exact" })
    .eq("id", applicationId)
    .eq("student_id", userId)
    .eq("status", "applied");
  return !error && (count ?? 0) > 0;
}
