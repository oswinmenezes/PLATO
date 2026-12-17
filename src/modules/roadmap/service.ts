import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { masteryLevel, type MasteryLevel } from "./mastery";

type Client = SupabaseClient;

export type Resource = { title: string; url: string };
export type Progress = "self" | "check" | null;

export type LessonSummary = {
  id: string;
  position: number;
  topicId: string;
  title: string;
  summary: string;
  subtopics: string[];
  resources: Resource[];
  estMinutes: number;
  optional: boolean;
  progress: Progress;
  mastery: MasteryLevel | null;
};

export type Milestone = {
  id: string;
  position: number;
  title: string;
  description: string;
  lessons: LessonSummary[];
  done: number;
};

export type RoadmapListing = { id: string; slug: string; domain: string; title: string; description: string; lessons: number; hours: number };

export type RoadmapView = RoadmapListing & {
  following: boolean;
  milestones: Milestone[];
  completed: number;
  passed: number;
  total: number;
  percent: number;
  next: LessonSummary | null;
  weak: { topicId: string; name: string; lessonId: string | null; score: number }[];
};

type LessonRow = {
  id: string;
  position: number;
  topic_id: string;
  title: string;
  summary: string;
  subtopics: string[];
  resources: unknown;
  est_minutes: number;
  is_optional: boolean;
};
type MilestoneRow = { id: string; position: number; title: string; description: string; roadmap_id: string; roadmap_lessons: LessonRow[] };

export function parseResources(value: unknown): Resource[] {
  return Array.isArray(value)
    ? (value as { title?: unknown; url?: unknown }[])
        .filter((r) => typeof r.title === "string" && typeof r.url === "string" && r.url.startsWith("https://"))
        .map((r) => ({ title: r.title as string, url: r.url as string }))
    : [];
}

async function structure(supabase: Client) {
  const [{ data: roadmaps }, { data: milestones }] = await Promise.all([
    supabase.from("roadmaps").select("id, slug, domain, title, description").eq("is_published", true).order("created_at"),
    supabase
      .from("roadmap_milestones")
      .select("id, position, title, description, roadmap_id, roadmap_lessons (id, position, topic_id, title, summary, subtopics, resources, est_minutes, is_optional)")
      .order("position"),
  ]);
  return { roadmaps: roadmaps ?? [], milestones: (milestones ?? []) as MilestoneRow[] };
}

type RoadmapRow = Omit<RoadmapListing, "lessons" | "hours">;

/** Load only the active curriculum for the dashboard, learning and interview prep. */
async function activeStructure(supabase: Client, userId: string) {
  const { data, error } = await supabase.from("student_roadmaps")
    .select(`roadmaps (
      id, slug, domain, title, description,
      roadmap_milestones (
        id, position, title, description, roadmap_id,
        roadmap_lessons (id, position, topic_id, title, summary, subtopics, resources, est_minutes, is_optional)
      )
    )`)
    .eq("student_id", userId).eq("status", "active").eq("roadmaps.is_published", true)
    .maybeSingle<{ roadmaps: (RoadmapRow & { roadmap_milestones: MilestoneRow[] }) | null }>();
  if (error) throw new Error("Could not load your active roadmap.");
  if (!data?.roadmaps) return { roadmaps: [], milestones: [], activeId: null };
  const { roadmap_milestones, ...roadmap } = data.roadmaps;
  return {
    roadmaps: [roadmap],
    milestones: roadmap_milestones.sort((a, b) => a.position - b.position),
    activeId: roadmap.id,
  };
}

async function catalog(supabase: Client, userId: string) {
  const [content, { data }] = await Promise.all([
    structure(supabase),
    supabase.from("student_roadmaps").select("roadmap_id").eq("student_id", userId).eq("status", "active").maybeSingle(),
  ]);
  return { ...content, activeId: data?.roadmap_id ?? null };
}

/** Planner only needs names, durations and the default selection. */
export async function getRoadmapChoices(supabase: Client, userId: string) {
  const { data } = await supabase.from("roadmaps")
    .select("slug, title, student_roadmaps(status), roadmap_milestones(roadmap_lessons(est_minutes))")
    .eq("is_published", true).eq("student_roadmaps.student_id", userId).order("created_at")
    .returns<{
      slug: string;
      title: string;
      student_roadmaps: { status: string }[];
      roadmap_milestones: { roadmap_lessons: { est_minutes: number }[] }[];
    }[]>();
  const available = (data ?? []).map(r => {
    const lessons = r.roadmap_milestones.flatMap(m => m.roadmap_lessons);
    const hours = Math.round(lessons.reduce((total, l) => total + l.est_minutes, 0) / 60);
    return { slug: r.slug, title: r.title, lessons: lessons.length, hours };
  });
  const followingSlug = data?.find(r => r.student_roadmaps.some(s => s.status === "active"))?.slug;
  return { available, followingSlug };
}

export function getActiveRoadmap(supabase: Client, userId: string) {
  return loadOverview(supabase, userId, activeStructure(supabase, userId));
}

/**
 * Published roadmaps, which one the student follows, and one roadmap in full
 * (the requested slug, else the followed one) with the student's progress.
 */
export async function getRoadmapOverview(
  supabase: Client,
  userId: string,
  slug?: string,
) {
  return loadOverview(supabase, userId, catalog(supabase, userId), slug);
}

async function loadOverview(
  supabase: Client,
  userId: string,
  content: Promise<{ roadmaps: RoadmapRow[]; milestones: MilestoneRow[]; activeId: string | null }>,
  slug?: string,
): Promise<{ available: RoadmapListing[]; followingSlug: string | null; view: RoadmapView | null }> {
  const [{ roadmaps, milestones, activeId }, { data: progress }, { data: mastery }, { data: topics }] = await Promise.all([
    content,
    supabase.from("lesson_progress").select("lesson_id, source").eq("student_id", userId),
    supabase.from("topic_mastery").select("topic_id, score").eq("student_id", userId),
    supabase.from("topics").select("id, name"),
  ]);
  const prog = new Map((progress ?? []).map((p) => [p.lesson_id, p.source as Progress]));
  const scores = new Map((mastery ?? []).map((m) => [m.topic_id, Number(m.score)]));
  const names = new Map((topics ?? []).map((t) => [t.id, t.name]));

  const byRoadmap = (id: string) => milestones.filter((m) => m.roadmap_id === id);
  const available = roadmaps.map((r) => {
    const lessons = byRoadmap(r.id).flatMap((m) => m.roadmap_lessons);
    return { ...r, lessons: lessons.length, hours: Math.round(lessons.reduce((s, l) => s + l.est_minutes, 0) / 60) };
  });
  const followingSlug = available.find((r) => r.id === activeId)?.slug ?? null;
  const listing = available.find((r) => r.slug === (slug ?? followingSlug));
  if (!listing) return { available, followingSlug, view: null };

  const ms: Milestone[] = byRoadmap(listing.id).map((m) => {
    const lessons = [...m.roadmap_lessons]
      .sort((a, b) => a.position - b.position)
      .map((l) => {
        const s = scores.get(l.topic_id);
        return {
          id: l.id,
          position: l.position,
          topicId: l.topic_id,
          title: l.title,
          summary: l.summary,
          subtopics: l.subtopics,
          resources: parseResources(l.resources),
          estMinutes: l.est_minutes,
          optional: l.is_optional,
          progress: prog.get(l.id) ?? null,
          mastery: s === undefined ? null : masteryLevel(s),
        };
      });
    return { id: m.id, position: m.position, title: m.title, description: m.description, lessons, done: lessons.filter((l) => l.progress).length };
  });
  const all = ms.flatMap((m) => m.lessons);
  const completed = all.filter((l) => l.progress).length;
  const lessonByTopic = new Map(all.map((l) => [l.topicId, l.id]));
  const inRoadmap = new Set(all.map((l) => l.topicId));
  const weak = [...scores.entries()]
    .filter(([t, s]) => inRoadmap.has(t) && masteryLevel(s) === "weak")
    .sort((a, b) => a[1] - b[1])
    .map(([topicId, score]) => ({ topicId, score, name: names.get(topicId) ?? topicId, lessonId: lessonByTopic.get(topicId) ?? null }));

  return {
    available,
    followingSlug,
    view: {
      ...listing,
      following: listing.slug === followingSlug,
      milestones: ms,
      completed,
      passed: all.filter((l) => l.progress === "check").length,
      total: all.length,
      percent: all.length ? Math.round((completed / all.length) * 100) : 0,
      next: all.find((l) => !l.progress && !l.optional) ?? all.find((l) => !l.progress) ?? null,
      weak,
    },
  };
}

export async function startRoadmap(supabase: Client, userId: string, roadmapId: string): Promise<{ ok: boolean; message?: string }> {
  // Switching roadmaps pauses the current one; topic progress is kept and shared.
  await supabase.from("student_roadmaps").update({ status: "paused" }).eq("student_id", userId).eq("status", "active");
  const { error } = await supabase
    .from("student_roadmaps")
    .upsert({ student_id: userId, roadmap_id: roadmapId, status: "active" }, { onConflict: "student_id,roadmap_id" });
  return error ? { ok: false, message: "Could not follow this roadmap. Please try again." } : { ok: true };
}

/** Self-marking: "I've learned this" (no XP). A passed check can't be unmarked. */
export async function setSelfDone(supabase: Client, userId: string, lessonId: string, done: boolean): Promise<boolean> {
  if (done) {
    const { error } = await supabase
      .from("lesson_progress")
      .upsert({ student_id: userId, lesson_id: lessonId, source: "self" }, { onConflict: "student_id,lesson_id", ignoreDuplicates: true });
    return !error;
  }
  const { error } = await supabase.from("lesson_progress").delete().eq("student_id", userId).eq("lesson_id", lessonId).eq("source", "self");
  return !error;
}

export type LessonDetail = {
  id: string;
  topicId: string;
  title: string;
  summary: string;
  keyPoints: string[];
  resources: Resource[];
  estMinutes: number;
  subtopics: string[];
  optional: boolean;
  progress: Progress;
  milestone: { position: number; title: string };
  roadmapTitle: string;
  roadmapId: string;
  roadmapSlug: string;
  mastery: { level: MasteryLevel; score: number } | null;
  lastAttempt: { score: number; total: number; passed: boolean; at: string } | null;
  prevId: string | null;
  nextId: string | null;
  following: boolean;
};

export async function getLesson(supabase: Client, userId: string, lessonId: string): Promise<LessonDetail | null> {
  const { data: l } = await supabase
    .from("roadmap_lessons")
    .select("id, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional, milestone_id, roadmap_milestones (position, title, roadmap_id, roadmaps (title, slug))")
    .eq("id", lessonId)
    .maybeSingle();
  if (!l || !l.roadmap_milestones) return null;
  const m = l.roadmap_milestones as unknown as {
    roadmap_id: string;
    position: number;
    title: string;
    roadmaps: { title: string; slug: string } | null;
  };

  const [{ data: milestones }, { data: done }, { data: mastery }, { data: attempt }, { data: mine }] = await Promise.all([
    supabase.from("roadmap_milestones")
      .select("position, roadmap_lessons(id, position)")
      .eq("roadmap_id", m.roadmap_id)
      .order("position")
      .returns<{ roadmap_lessons: { id: string; position: number }[] }[]>(),
    supabase.from("lesson_progress").select("source").eq("student_id", userId).eq("lesson_id", lessonId).maybeSingle(),
    supabase.from("topic_mastery").select("score").eq("student_id", userId).eq("topic_id", l.topic_id).maybeSingle(),
    supabase
      .from("topic_check_attempts")
      .select("score, total, passed, created_at")
      .eq("student_id", userId)
      .eq("topic_id", l.topic_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("student_roadmaps").select("roadmap_id").eq("student_id", userId).eq("status", "active").maybeSingle(),
  ]);
  const order = (milestones ?? [])
    .flatMap((x) => [...x.roadmap_lessons].sort((a, b) => a.position - b.position).map((y) => y.id));
  const i = order.indexOf(lessonId);
  const resources = parseResources(l.resources);
  const score = mastery ? Number(mastery.score) : null;

  return {
    id: l.id,
    topicId: l.topic_id,
    title: l.title,
    summary: l.summary,
    keyPoints: l.key_points,
    resources,
    estMinutes: l.est_minutes,
    subtopics: l.subtopics,
    optional: l.is_optional,
    progress: (done?.source as Progress) ?? null,
    milestone: { position: m.position, title: m.title },
    roadmapTitle: m.roadmaps?.title ?? "Roadmap",
    roadmapId: m.roadmap_id,
    roadmapSlug: m.roadmaps?.slug ?? "",
    mastery: score === null ? null : { level: masteryLevel(score), score },
    lastAttempt: attempt ? { score: attempt.score, total: attempt.total, passed: attempt.passed, at: attempt.created_at } : null,
    prevId: i > 0 ? order[i - 1] : null,
    nextId: i >= 0 && i < order.length - 1 ? order[i + 1] : null,
    following: mine?.roadmap_id === m.roadmap_id,
  };
}

export type CheckQuestion = { id: string; prompt: string; options: { i: number; text: string }[] };

export async function getTopicCheck(supabase: Client, topicId: string): Promise<CheckQuestion[]> {
  const { data } = await supabase.rpc("topic_check", { p_topic: topicId });
  return (data ?? []).map((q: CheckQuestion) => ({ id: q.id, prompt: q.prompt, options: (q.options ?? []) as CheckQuestion["options"] }));
}

export type CheckResult = {
  score: number;
  total: number;
  passed: boolean;
  lessonsCompleted: number;
  xpAwarded: number;
  xpTotal: number;
  results: { id: string; chosen: number | null; correct: number; explanation: string }[];
};

export async function submitTopicCheck(
  supabase: Client,
  topicId: string,
  answers: Record<string, number>,
): Promise<{ ok: true; result: CheckResult } | { ok: false; message: string }> {
  const { data, error } = await supabase.rpc("submit_topic_check", { p_topic: topicId, p_answers: answers });
  if (error || !data) {
    return { ok: false, message: error?.code === "54000" ? "Too many attempts. Take a break and try again later." : "Could not grade your check. Please try again." };
  }
  const r = data as {
    score: number;
    total: number;
    passed: boolean;
    lessons_completed: number;
    xp_awarded?: number;
    xp_total?: number;
    results: CheckResult["results"];
  };
  return {
    ok: true,
    result: {
      score: r.score,
      total: r.total,
      passed: r.passed,
      lessonsCompleted: r.lessons_completed,
      xpAwarded: Number(r.xp_awarded ?? 0),
      xpTotal: Number(r.xp_total ?? 0),
      results: r.results,
    },
  };
}
