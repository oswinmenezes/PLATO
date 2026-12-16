import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  ClipboardPenIcon,
  MapIcon,
  TargetIcon,
  TrophyIcon,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, utcToZonedLocal } from "@/lib/time";
import { listSkillBadges } from "@/modules/gamification/skill-badges";
import { buildStudentChecklist } from "@/modules/planner/today";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { getCodingProfiles } from "@/modules/student/coding-profiles";
import { getStudentOverview } from "@/modules/student/service";
import { listEventsForStudent } from "@/modules/events/service";
import { listJobsForStudent, listMyApplications } from "@/modules/recruitment/service";
import { CodingSnapshot } from "../coding-snapshot";
import { MasteryBadge } from "../roadmap/mastery-badge";
import { buildCalendarItems, type CalendarItem, type CalendarKind } from "../planner/items";
import { TodaysChecklist } from "./todays-checklist";

export const metadata: Metadata = { title: "My learning · PLATO" };

const SKILL_STATUS: Record<string, string> = {
  applied: "Applied",
  scheduled: "Test scheduled",
  passed: "Earned",
  failed: "Not passed",
};

const ITEM_ICON: Record<CalendarKind, LucideIcon> = {
  assessment: ClipboardPenIcon,
  my_event: CalendarCheckIcon,
  job_deadline: BriefcaseIcon,
  open_event: CalendarDaysIcon,
};

/** Everything the student is working on now, gathered from the existing records. */
export default async function MyLearningPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const tz = viewer.timezone;
  const today = utcToZonedLocal(new Date().toISOString(), tz).slice(0, 10);
  const [roadmap, coding, overview, skillBadges, events, jobs, applications] =
    await Promise.all([
      getRoadmapOverview(supabase, viewer.userId),
      getCodingProfiles(supabase, viewer.userId),
      getStudentOverview(supabase, viewer.userId),
      listSkillBadges(supabase, viewer.userId),
      listEventsForStudent(supabase, viewer.userId),
      listJobsForStudent(supabase, viewer.userId),
      listMyApplications(supabase, viewer.userId),
    ]);

  const upcoming: CalendarItem[] = buildCalendarItems(
    {
      events,
      jobs: jobs.map((j) => ({
        id: j.id,
        title: j.title,
        companyName: j.companyName,
        apply_deadline: j.apply_deadline,
        eligible: j.eligibility.eligible,
        applied: j.applicationStatus !== null,
        open: j.acceptingApplications,
      })),
      applications,
    },
    tz,
  )
    .filter((item) => item.day >= today)
    .slice(0, 5);

  const view = roadmap.followingSlug ? roadmap.view : null;
  const checklist = await buildStudentChecklist(supabase, viewer.userId, today, view);
  const lessons = view?.milestones.flatMap((m) => m.lessons) ?? [];
  const recent = lessons.filter((l) => l.progress).slice(-3).reverse();
  const skills = [...new Set([...overview.details.skills, ...overview.details.domains])];
  const appliedBadges = skillBadges.filter((b) => b.status !== "none").slice(0, 4);

  return (
    <>
      <PageHeader
        title="My learning"
        description="The roadmap you follow, your coding practice, skills, targets and upcoming deadlines in one place."
        actions={
          <Button asChild variant="outline">
            <Link href="/student/roadmap">
              <MapIcon />
              Browse roadmaps
            </Link>
          </Button>
        }
      />

      <TodaysChecklist
        items={checklist.items}
        pace={checklist.pace}
        planTitle={checklist.planTitle}
        planDay={checklist.planDay}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{view ? `${view.title} roadmap` : "Your roadmap"}</CardTitle>
            <CardDescription>
              {view ? `${view.completed} of ${view.total} topics learned · ${view.passed} checks passed` : "You are not following a roadmap yet."}
            </CardDescription>
            {view && <CardAction className="text-2xl font-semibold tabular-nums">{view.percent}%</CardAction>}
          </CardHeader>
          <CardContent>
            {view ? (
              <div className="flex flex-col gap-4">
                <Progress value={view.percent} aria-label={`${view.percent}% of the roadmap learned`} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-3 rounded-lg border p-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Up next</p>
                      <p className="truncate font-medium">{view.next?.title ?? "Every topic learned"}</p>
                    </div>
                    {view.next ? (
                      <Button asChild size="sm" className="w-fit">
                        <Link href={`/student/roadmap/${view.next.id}`}>
                          Continue
                          <ArrowRightIcon />
                        </Link>
                      </Button>
                    ) : (
                      <p className="text-xs text-muted-foreground">Pass the remaining checks to prove what you know.</p>
                    )}
                  </div>
                  <div className="min-w-0 rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Recently learned</p>
                    {recent.length === 0 ? (
                      <p className="mt-1 text-sm text-muted-foreground">Mark a topic learned to see it here.</p>
                    ) : (
                      <ul className="mt-2 flex flex-col gap-2">
                        {recent.map((lesson) => (
                          <li key={lesson.id} className="flex min-w-0 items-center justify-between gap-2 text-sm">
                            <Link href={`/student/roadmap/${lesson.id}`} className="truncate hover:underline">
                              {lesson.title}
                            </Link>
                            {lesson.mastery && <MasteryBadge level={lesson.mastery} />}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <Button asChild variant="ghost" size="sm" className="w-fit">
                  <Link href={`/student/roadmap?r=${view.slug}`}>
                    Open full roadmap
                    <ArrowRightIcon />
                  </Link>
                </Button>
              </div>
            ) : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MapIcon />
                  </EmptyMedia>
                  <EmptyTitle>No roadmap selected</EmptyTitle>
                  <EmptyDescription>Pick the path you want to follow and it will show up here with your progress.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button asChild>
                    <Link href="/student/roadmap">Explore roadmaps</Link>
                  </Button>
                </EmptyContent>
              </Empty>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Needs revision</CardTitle>
            <CardDescription>Weak topics from your checks.</CardDescription>
          </CardHeader>
          <CardContent>
            {!view || view.weak.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing weak right now.</p>
            ) : (
              <ul className="flex flex-col divide-y rounded-lg border">
                {view.weak.slice(0, 5).map((topic) => (
                  <li key={topic.topicId} className="flex items-center justify-between gap-2 p-3 text-sm">
                    <span className="min-w-0 truncate">{topic.name}</span>
                    {topic.lessonId ? (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/student/roadmap/${topic.lessonId}`}>Revise</Link>
                      </Button>
                    ) : (
                      <span className="shrink-0 tabular-nums text-muted-foreground">{Math.round(topic.score * 100)}%</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coding practice</CardTitle>
          <CardDescription>Activity from the accounts you have linked and verified.</CardDescription>
          <CardAction>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/profile">Manage accounts</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <CodingSnapshot profiles={coding} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TargetIcon className="size-4 text-muted-foreground" />
              Skills & targets
            </CardTitle>
            <CardDescription>What you are building toward.</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/student/profile">Edit profile</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <section className="flex flex-col gap-2">
              <p className="text-sm font-medium">Skills & interests</p>
              {skills.length === 0 ? (
                <p className="text-sm text-muted-foreground">No skills or interests added yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <span key={skill} className="rounded-full bg-muted px-2.5 py-1 text-xs">
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <Separator />

            <section className="flex flex-col gap-2">
              <p className="text-sm font-medium">Applied skill badges</p>
              {appliedBadges.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No badge applications yet. <Link href="/student/badges" className="underline-offset-4 hover:underline">Explore badges</Link>.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {appliedBadges.map((badge) => (
                    <li key={badge.slug} className="flex min-w-0 items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <TrophyIcon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{badge.name}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {SKILL_STATUS[badge.status] ?? badge.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <Separator />

            <section className="flex flex-col gap-2">
              <p className="text-sm font-medium">Target companies</p>
              {overview.targets.length === 0 ? (
                <p className="text-sm text-muted-foreground">No targets yet. Add them on your profile.</p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                  {overview.targets.slice(0, 5).map((target) => (
                    <li key={target.id} className="flex min-w-0 flex-col gap-0.5 p-3">
                      <span className="truncate font-medium">{target.companyName}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {[
                          target.role,
                          target.targetDate && formatDate(`${target.targetDate}T12:00:00Z`, tz),
                        ]
                          .filter(Boolean)
                          .join(" · ") || "No details"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDaysIcon className="size-4 text-muted-foreground" />
              Coming up
            </CardTitle>
            <CardDescription>Events, deadlines and interviews from your planner.</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/student/planner">Open planner</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing scheduled yet. Your next deadlines will appear here.</p>
            ) : (
              <ul className="flex flex-col divide-y rounded-lg border">
                {upcoming.map((item) => {
                  const Icon = ITEM_ICON[item.kind];
                  return (
                    <li key={item.key} className="flex items-start gap-3 p-3">
                      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <Link href={item.href} className="block truncate font-medium hover:underline">
                          {item.title}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">{formatDateTime(item.at, tz)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
