import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { masteryLevel, type MasteryLevel } from "./mastery";

type Client = SupabaseClient<Database>;

export type Resource = { title: string; url: string };

export type LessonSummary = {
  id: string;
  position: number;
  topicId: string;
  title: string;
  estMinutes: number;
  done: boolean;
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

export type ActiveRoadmap = RoadmapListing & {
  startedAt: string;
  milestones: Milestone[];
  completed: number;
  total: number;
  percent: number;
  next: LessonSummary | null;
  weak: { topicId: string; name: string; lessonId: string | null; score: number }[];
};

type LessonRow = { id: string; position: number; topic_id: string; title: string; est_minutes: number };
type MilestoneRow = { id: string; position: number; title: string; description: string; roadmap_id: string; roadmap_lessons: LessonRow[] };

async function structure(supabase: Client) {
  const [{ data: roadmaps }, { data: milestones }] = await Promise.all([
    supabase.from("roadmaps").select("id, slug, domain, title, description").eq("is_published", true).order("title"),
    supabase
      .from("roadmap_milestones")
      .select("id, position, title, description, roadmap_id, roadmap_lessons (id, position, topic_id, title, est_minutes)")
      .order("position"),
  ]);
  return { roadmaps: roadmaps ?? [], milestones: (milestones ?? []) as MilestoneRow[] };
}

/** Published roadmaps, plus the student's active one with progress. */
export async function getRoadmapOverview(
  supabase: Client,
  userId: string,
): Promise<{ available: RoadmapListing[]; active: ActiveRoadmap | null }> {
  const [{ roadmaps, milestones }, { data: mine }, { data: progress }, { data: mastery }, { data: topics }] = await Promise.all([
    structure(supabase),
    supabase.from("student_roadmaps").select("roadmap_id, started_at").eq("student_id", userId).eq("status", "active").maybeSingle(),
    supabase.from("lesson_progress").select("lesson_id").eq("student_id", userId),
    supabase.from("topic_mastery").select("topic_id, score").eq("student_id", userId),
    supabase.from("topics").select("id, name"),
  ]);
  const done = new Set((progress ?? []).map((p) => p.lesson_id));
  const scores = new Map((mastery ?? []).map((m) => [m.topic_id, Number(m.score)]));
  const names = new Map((topics ?? []).map((t) => [t.id, t.name]));

  const byRoadmap = (id: string) => milestones.filter((m) => m.roadmap_id === id);
  const available = roadmaps.map((r) => {
    const lessons = byRoadmap(r.id).flatMap((m) => m.roadmap_lessons);
    return { ...r, lessons: lessons.length, hours: Math.round(lessons.reduce((s, l) => s + l.est_minutes, 0) / 60) };
  });

  const listing = mine && available.find((r) => r.id === mine.roadmap_id);
  if (!mine || !listing) return { available, active: null };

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
          estMinutes: l.est_minutes,
          done: done.has(l.id),
          mastery: s === undefined ? null : masteryLevel(s),
        };
      });
    return { id: m.id, position: m.position, title: m.title, description: m.description, lessons, done: lessons.filter((l) => l.done).length };
  });
  const all = ms.flatMap((m) => m.lessons);
  const completed = all.filter((l) => l.done).length;
  const lessonByTopic = new Map(all.map((l) => [l.topicId, l.id]));
  const weak = [...scores.entries()]
    .filter(([, s]) => masteryLevel(s) === "weak")
    .sort((a, b) => a[1] - b[1])
    .map(([topicId, score]) => ({ topicId, score, name: names.get(topicId) ?? topicId, lessonId: lessonByTopic.get(topicId) ?? null }));

  return {
    available,
    active: {
      ...listing,
      startedAt: mine.started_at,
      milestones: ms,
      completed,
      total: all.length,
      percent: all.length ? Math.round((completed / all.length) * 100) : 0,
      next: all.find((l) => !l.done) ?? null,
      weak,
    },
  };
}

export async function startRoadmap(supabase: Client, userId: string, roadmapId: string): Promise<{ ok: boolean; message?: string }> {
  // Switching roadmaps pauses the current one; progress on topics is kept.
  await supabase.from("student_roadmaps").update({ status: "paused" }).eq("student_id", userId).eq("status", "active");
  const { error } = await supabase
    .from("student_roadmaps")
    .upsert({ student_id: userId, roadmap_id: roadmapId, status: "active" }, { onConflict: "student_id,roadmap_id" });
  return error ? { ok: false, message: "Could not start this roadmap. Please try again." } : { ok: true };
}

export type LessonDetail = {
  id: string;
  topicId: string;
  title: string;
  summary: string;
  keyPoints: string[];
  resources: Resource[];
  estMinutes: number;
  milestone: { position: number; title: string };
  roadmapTitle: string;
  roadmapId: string;
  done: boolean;
  mastery: { level: MasteryLevel; score: number } | null;
  lastAttempt: { score: number; total: number; passed: boolean; at: string } | null;
  prevId: string | null;
  nextId: string | null;
  following: boolean;
};

export async function getLesson(supabase: Client, userId: string, lessonId: string): Promise<LessonDetail | null> {
  const { data: l } = await supabase
    .from("roadmap_lessons")
    .select("id, topic_id, title, summary, key_points, resources, est_minutes, milestone_id, roadmap_milestones (position, title, roadmap_id, roadmaps (title))")
    .eq("id", lessonId)
    .maybeSingle();
  if (!l || !l.roadmap_milestones) return null;
  const m = l.roadmap_milestones;

  const [{ milestones }, { data: done }, { data: mastery }, { data: attempt }, { data: mine }] = await Promise.all([
    structure(supabase),
    supabase.from("lesson_progress").select("lesson_id").eq("student_id", userId).eq("lesson_id", lessonId).maybeSingle(),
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
  const order = milestones
    .filter((x) => x.roadmap_id === m.roadmap_id)
    .flatMap((x) => [...x.roadmap_lessons].sort((a, b) => a.position - b.position).map((y) => y.id));
  const i = order.indexOf(lessonId);
  const resources = Array.isArray(l.resources)
    ? (l.resources as { title?: unknown; url?: unknown }[])
        .filter((r) => typeof r.title === "string" && typeof r.url === "string" && r.url.startsWith("https://"))
        .map((r) => ({ title: r.title as string, url: r.url as string }))
    : [];
  const score = mastery ? Number(mastery.score) : null;

  return {
    id: l.id,
    topicId: l.topic_id,
    title: l.title,
    summary: l.summary,
    keyPoints: l.key_points,
    resources,
    estMinutes: l.est_minutes,
    milestone: { position: m.position, title: m.title },
    roadmapTitle: m.roadmaps?.title ?? "Roadmap",
    roadmapId: m.roadmap_id,
    done: Boolean(done),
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
  return (data ?? []).map((q) => ({ id: q.id, prompt: q.prompt, options: (q.options ?? []) as CheckQuestion["options"] }));
}

export type CheckResult = {
  score: number;
  total: number;
  passed: boolean;
  lessonsCompleted: number;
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
  const r = data as { score: number; total: number; passed: boolean; lessons_completed: number; results: CheckResult["results"] };
  return { ok: true, result: { score: r.score, total: r.total, passed: r.passed, lessonsCompleted: r.lessons_completed, results: r.results } };
}
