import { getPractice } from "@/modules/insights/service";
import { skills } from "@/modules/insights/skills";
import { Launch } from "./events/[id]/launch";
import { StudyDayRefresh } from "./study-day-refresh";
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ListFilterIcon,
  TrophyIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCollection } from "@/components/achievement-badges";
import { PageHeader } from "@/components/dashboard-shell";
import { ApplicationStatusBadge } from "@/components/job-badges";
import { StatusBadge, StreakBadge, UnverifiedBadge, XpBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireOnboardedStudent } from "../student-access";
import { formatDateTime, utcToZonedLocal } from "@/lib/time";
import { listCalendarEvents } from "@/modules/events/service";
import { badgeShortLabel } from "@/modules/gamification/badges";
import { levelProgress } from "@/modules/gamification/levels";
import { getXpSummary } from "@/modules/gamification/service";
import { APPLICATION_STATUS_LABELS, PIPELINE } from "@/modules/recruitment/schemas";
import { getStudentSchedule } from "@/modules/recruitment/student-schedule";
import { getCodingProfiles } from "@/modules/student/coding-profiles";
import { buildStudentChecklist } from "@/modules/planner/today";
import { getActiveRoadmap } from "@/modules/roadmap/service";
import { CodingSnapshot } from "./coding-snapshot";
import { buildDeadlines } from "./deadlines";
import { TodaysChecklist } from "./my-learning/todays-checklist";

export const metadata: Metadata = { title: "Student dashboard · PLATO" };

export default async function StudentDashboard() {
  const { viewer, supabase } = await requireOnboardedStudent();

  const tz = viewer.timezone;
  const today = utcToZonedLocal(new Date().toISOString(), tz).slice(0, 10);
  const [{ jobs, applications, academics: a, collegeName }, events, xp, checklist, coding, practice] = await Promise.all([
    getStudentSchedule(supabase, viewer.userId),
    listCalendarEvents(supabase, viewer.userId, true),
    getXpSummary(supabase),
    buildStudentChecklist(supabase, viewer.userId, today, getActiveRoadmap(supabase, viewer.userId)),
    getCodingProfiles(supabase, viewer.userId),
    getPractice(supabase),
  ]);
  const now = new Date().toISOString();
  const upcoming = events
    .filter(e => e.status === "published" && (e.registered || Date.parse(e.registration_closes_at) > Date.parse(now)))
    .sort((a,b) => Number(b.registered) - Number(a.registered))
    .slice(0,4);
  const openJobs = jobs.filter((j) => !j.applied);
  const eligibleOpen = openJobs.filter((j) => j.eligible);
  const activeApps = applications.filter((a) => !["selected", "rejected", "withdrawn"].includes(a.status));
  const deadlines = buildDeadlines({ jobs: eligibleOpen, events, days: 14 });
  const progress = levelProgress(xp.xp);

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

      <Card>
        <CardHeader>
          <CardTitle>Events & assessments</CardTitle>
          <CardAction><Link className="text-sm underline" href="/student/events#setup">App setup & downloads</Link></CardAction>
        </CardHeader>
        <CardContent className="space-y-3">
          {upcoming.map(e => <div key={e.id} className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-medium">{e.title}</p>
            <p className="text-sm text-muted-foreground">{formatDateTime(e.starts_at,tz)} · {e.owner_type === "company" ? "Company" : e.owner_type === "org" ? "Organization" : "Plato"}{e.registered && " · Registered"}</p></div>
            {e.registered && e.kind === "mcq_contest" && Date.parse(e.starts_at) <= Date.parse(now) ? (
              <Launch id={e.id} starts={e.starts_at} ends={e.ends_at} />
            ) : (
              <Button asChild size="sm" variant={e.registered ? "default" : "outline"}>
                <Link href={`/student/events/${e.id}`}>{e.registered ? "View event" : "View & register"}</Link>
              </Button>
            )}
          </div>)}
          <Link href="/student/events" className="text-sm underline">Browse all events</Link>
        </CardContent>
      </Card>

      {/* 1. Today's work comes first, built from the saved planner plan. */}
      <StudyDayRefresh today={today} tz={tz} />
      <TodaysChecklist
        key={today}
        items={checklist.items}
        pace={checklist.pace}
        planTitle={checklist.planTitle}
        planDay={checklist.planDay}
      />

      {practice && practice.skills.some((v) => v !== null) && (
        <Card>
          <CardHeader>
            <CardTitle>Practice skills</CardTitle>
            <CardDescription>
              {practice.synthetic
                ? "Includes synthetic practice data where scores are missing. Your results replace these values as you practise."
                : "Average mastery across your measured topics."}
              {practice.assessment !== null && ` Topic check accuracy · ${practice.assessment}%`}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-x-8 gap-y-4 md:grid-cols-2">
            {skills.map((name, i) => {
              const value = practice.skills[i];
              return (
                <div key={name} className="grid gap-2 text-sm">
                  <div className="flex justify-between"><span>{name}</span><span>{value == null ? "—" : value + "%"}</span></div>
                  <div className="h-2 rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: (value ?? 0) + "%", backgroundColor: ["#93c5fd", "#fdba74", "#c4b5fd"][i % 3] }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* LeetCode and GitHub activity, pinned near the top of the dashboard. */}
      <Card>
        <CardHeader>
          <CardTitle>Coding activity</CardTitle>
          <CardDescription>
            Your LeetCode and GitHub activity. Open your profile to manage accounts and see projects.
          </CardDescription>
          <CardAction>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/profile">Manage</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <CodingSnapshot profiles={coding} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 2. Eligibility */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListFilterIcon className="size-5 text-primary" />
              Eligibility
            </CardTitle>
            <CardAction>
              {a?.status === "verified" ? (
                <StatusBadge
                  status="approved"
                  label={a.verified_by_type === "registrar" ? `Verified by ${collegeName ?? "your college"}` : "Verified by Plato (documents)"}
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
                  <span className="tabular-nums">{openJobs.length}</span> open jobs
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
                Badges <span className="text-muted-foreground">{badgeShortLabel(xp.badges.length)}</span>
              </span>
              <BadgeCollection badges={xp.badges} tz={tz} />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
