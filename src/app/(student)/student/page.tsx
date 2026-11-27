import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  RouteIcon,
  ShieldCheckIcon,
  TrophyIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCollection } from "@/components/achievement-badges";
import { PageHeader } from "@/components/dashboard-shell";
import { ApplicationStatusBadge } from "@/components/job-badges";
import { StatusBadge, StreakBadge, UnverifiedBadge, XpBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { listEventsForStudent } from "@/modules/events/service";
import { BADGES } from "@/modules/gamification/badges";
import { levelProgress } from "@/modules/gamification/levels";
import { getXpSummary } from "@/modules/gamification/service";
import { APPLICATION_STATUS_LABELS, PIPELINE } from "@/modules/recruitment/schemas";
import { listJobsForStudent, listMyApplications } from "@/modules/recruitment/service";
import { getStudentOverview, isOnboarded } from "@/modules/student/service";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { buildDeadlines } from "./deadlines";

export const metadata: Metadata = { title: "Student dashboard · PLATO" };

export default async function StudentDashboard() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  if (!(await isOnboarded(supabase, viewer.userId))) redirect("/welcome");

  const [overview, jobs, applications, events, xp, roadmap] = await Promise.all([
    getStudentOverview(supabase, viewer.userId),
    listJobsForStudent(supabase, viewer.userId),
    listMyApplications(supabase, viewer.userId),
    listEventsForStudent(supabase, viewer.userId),
    getXpSummary(supabase),
    getRoadmapOverview(supabase, viewer.userId),
  ]);
  const road = roadmap.followingSlug ? roadmap.view : null;
  const tz = viewer.timezone;
  const openJobs = jobs.filter((j) => j.acceptingApplications);
  const eligibleOpen = openJobs.filter((j) => j.eligibility.eligible && !j.applicationStatus);
  const activeApps = applications.filter((a) => !["selected", "rejected", "withdrawn"].includes(a.status));
  const deadlines = buildDeadlines({ jobs: eligibleOpen, events, days: 14 });
  const progress = levelProgress(xp.xp);
  const a = overview.academics;

  return (
    <>
      <PageHeader
        title={viewer.displayName ? `Welcome, ${viewer.displayName}` : "Welcome"}
        description="Here is where your placement prep stands today."
        actions={
          <div className="flex gap-2">
            <XpBadge xp={xp.xp} />
            <StreakBadge days={xp.current_streak} />
          </div>
        }
      />

      {/* 1. Today's work comes first (study planner arrives in Phase 5). */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardListIcon className="size-5 text-primary" />
            Today&apos;s work
          </CardTitle>
          <CardDescription>
            Your daily study plan is coming next: a short checklist with time estimates, built from
            your roadmap, weak topics and deadlines. Until then, continue your roadmap.
          </CardDescription>
          <CardAction>
            <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Coming soon</span>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {road ? (
            <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="truncate">
                    {road.next ? (
                      <>
                        <span className="text-muted-foreground">Next lesson: </span>
                        <span className="font-medium">{road.next.title}</span>
                      </>
                    ) : (
                      <span className="font-medium">Every topic learned</span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{road.percent}%</span>
                </div>
                <Progress value={road.percent} aria-label={`${road.title}: ${road.percent}% complete`} />
              </div>
              <Button asChild>
                <Link href={road.next ? `/student/roadmap/${road.next.id}` : "/student/roadmap"}>
                  <RouteIcon />
                  {road.next ? "Continue roadmap" : "View roadmap"}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm">Start a roadmap to get a step-by-step path through placement topics.</p>
              <Button asChild>
                <Link href="/student/roadmap">
                  <RouteIcon />
                  Choose a roadmap
                </Link>
              </Button>
            </div>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline">
              <Link href="/student/events">
                <CalendarDaysIcon />
                Join an event
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/student/jobs">
                <BriefcaseIcon />
                Browse jobs
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 2. Eligibility */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheckIcon className="size-5 text-primary" />
              Eligibility
            </CardTitle>
            <CardAction>
              {a?.status === "verified" ? (
                <StatusBadge
                  status="approved"
                  label={a.verified_by_type === "registrar" ? `Verified by ${overview.college?.name ?? "your college"}` : "Verified by Plato (documents)"}
                />
              ) : a?.status === "pending" ? (
                <StatusBadge status="pending" label="Under review" />
              ) : (
                <UnverifiedBadge />
              )}
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {a?.status === "verified" ? (
              <>
                <p>
                  You are eligible for{" "}
                  <span className="font-semibold tabular-nums">{eligibleOpen.length}</span> of{" "}
                  <span className="tabular-nums">{openJobs.filter((j) => !j.applicationStatus).length}</span> open jobs
                  you haven&apos;t applied to.
                </p>
                <p className="text-muted-foreground">
                  CGPA {Number(a.cgpa).toFixed(2)} · {a.backlogs} active backlog{a.backlogs === 1 ? "" : "s"} · {a.department}
                </p>
                <Button asChild size="sm" className="w-fit">
                  <Link href="/student/jobs">
                    See jobs
                    <ArrowRightIcon />
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <p>
                  {a?.status === "pending"
                    ? "Your document is being reviewed. You can apply once your academics are verified."
                    : "You can browse every job, but you can apply only once your academics are verified."}
                </p>
                {a?.status !== "pending" && (
                  <Button asChild size="sm" className="w-fit">
                    <Link href="/student/profile">
                      Get verified
                      <ArrowRightIcon />
                    </Link>
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* 3. Applications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BriefcaseIcon className="size-5 text-primary" />
              Applications
            </CardTitle>
            <CardDescription>
              {activeApps.length} active · {applications.filter((x) => x.status === "selected").length} selected
            </CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/student/applications">All</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {applications.length === 0 ? (
              <p className="text-sm text-muted-foreground">No applications yet.</p>
            ) : (
              <>
                <div className="mb-3 grid grid-cols-3 gap-1 text-center text-xs sm:grid-cols-5">
                  {PIPELINE.map((s) => (
                    <div key={s} className="rounded-md bg-muted/60 px-1 py-1.5">
                      <div className="text-base font-semibold tabular-nums">
                        {applications.filter((x) => x.status === s).length}
                      </div>
                      <div className="truncate text-muted-foreground">{APPLICATION_STATUS_LABELS[s]}</div>
                    </div>
                  ))}
                </div>
                <ul className="flex flex-col divide-y text-sm">
                  {applications.slice(0, 3).map((x) => (
                    <li key={x.id} className="flex items-center gap-2 py-2">
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{x.job.title}</span>
                        <span className="text-muted-foreground"> · {x.job.companyName}</span>
                      </span>
                      <ApplicationStatusBadge status={x.status} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        {/* 4. Upcoming deadlines */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClockIcon className="size-5 text-primary" />
              Upcoming deadlines
            </CardTitle>
            <CardDescription>Next 14 days</CardDescription>
          </CardHeader>
          <CardContent>
            {deadlines.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing due in the next two weeks.</p>
            ) : (
              <ul className="flex flex-col divide-y text-sm">
                {deadlines.slice(0, 6).map((d) => (
                  <li key={d.key} className="flex items-start gap-3 py-2">
                    {d.kind === "job" ? (
                      <BriefcaseIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Job" />
                    ) : (
                      <CalendarDaysIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Event" />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
                      <Link href={d.href} className="truncate hover:underline sm:flex-1">
                        {d.title}
                      </Link>
                      <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">
                        {d.label} {formatDateTime(d.at, tz)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* 5. XP and streak */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrophyIcon className="size-5 text-xp" />
              XP and streak
            </CardTitle>
            <CardDescription>
              +{xp.today_xp} XP today · longest streak {xp.longest_streak} {xp.longest_streak === 1 ? "day" : "days"}
            </CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/student/leaderboard">Leaderboard</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Level {progress.level}</span>
                <span className="text-muted-foreground tabular-nums">
                  {xp.xp} / {progress.to} XP
                </span>
              </div>
              <Progress value={progress.ratio * 100} aria-label={`Progress to level ${progress.level + 1}`} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm">
                Badges <span className="text-muted-foreground tabular-nums">{xp.badges.length}/{BADGES.length}</span>
              </span>
              <BadgeCollection badges={xp.badges} tz={tz} />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
