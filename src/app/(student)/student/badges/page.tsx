import { TestAppDownload } from "@/components/test-app-download";
import {
  BrainIcon,
  BracesIcon,
  CalculatorIcon,
  CircleCheckIcon,
  CircleIcon,
  ClockIcon,
  CloudIcon,
  CodeIcon,
  ContainerIcon,
  CpuIcon,
  InfoIcon,
  type LucideIcon,
  MonitorIcon,
  NetworkIcon,
  TerminalIcon,
  TrophyIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { BadgeCollection } from "@/components/achievement-badges";
import { PageHeader } from "@/components/dashboard-shell";
import { PlainIconBadge, VerifiedTick } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { badgeCountLabel } from "@/modules/gamification/badges";
import { getXpSummary } from "@/modules/gamification/service";
import { listSkillBadges, type SkillBadge } from "@/modules/gamification/skill-badges";
import { ApplyBadgeButton, WithdrawBadgeButton } from "./badge-actions";

export const metadata: Metadata = { title: "Badges · PLATO" };

const ICONS: Record<string, LucideIcon> = {
  braces: BracesIcon,
  network: NetworkIcon,
  cpu: CpuIcon,
  calculator: CalculatorIcon,
  code: CodeIcon,
  brain: BrainIcon,
  cloud: CloudIcon,
  terminal: TerminalIcon,
  container: ContainerIcon,
};

export default async function BadgesPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [badges, xp] = await Promise.all([listSkillBadges(supabase, viewer.userId), getXpSummary(supabase)]);

  return (
    <>
      <PageHeader title="Badges" description="Achievements you've earned, and skill badges you can apply to test for." />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-xp/10 text-xp">
              <TrophyIcon className="size-5" />
            </span>
            <div>
              <CardTitle>Achievements</CardTitle>
              <CardDescription>Earned automatically from real activity. Hover a badge to see what it&apos;s for.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-4 py-3">
            <span className="text-sm font-medium">Your collection</span>
            <span className="text-sm tabular-nums text-muted-foreground">
              {badgeCountLabel(xp.badges.length)}
            </span>
          </div>
          <BadgeCollection badges={xp.badges} tz={viewer.timezone} />
        </CardContent>
      </Card>

      <Alert>
        <MonitorIcon />
        <AlertTitle>Skill badge tests run in the Plato Test App</AlertTitle>
        <AlertDescription>
          Each badge is earned by passing a timed MCQ test in the Plato Test App for Windows. Apply now and
          we&apos;ll notify you when your test opens. Passing the related topic checks on the roadmap is the best preparation.
          <TestAppDownload />
        </AlertDescription>
      </Alert>

      <div className="grid auto-rows-fr gap-4 md:grid-cols-2 xl:grid-cols-3">
        {badges.map((badge) => (
          <SkillBadgeCard key={badge.slug} badge={badge} />
        ))}
      </div>
    </>
  );
}

function SkillBadgeCard({ badge: b }: { badge: SkillBadge }) {
  const Icon = ICONS[b.icon] ?? VerifiedTick;
  const ready = b.topics.filter((t) => t.passed).length;
  const pct = b.topics.length ? Math.round((ready / b.topics.length) * 100) : 0;
  const applied = b.status === "applied" && b.applicationId;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-6" />
          </span>
          <div className="flex items-center gap-1.5">
            {b.status === "passed" && (
              <PlainIconBadge label={`${b.name} badge earned`}>
                <VerifiedTick />
              </PlainIconBadge>
            )}
            {(b.status === "applied" || b.status === "scheduled") && (
              <PlainIconBadge
                label={b.status === "applied" ? "Applied: waiting for the test to open" : "Test scheduled"}
                variant="outline"
                className="text-warning"
              >
                <ClockIcon />
              </PlainIconBadge>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <CardTitle className="text-lg">{b.name}</CardTitle>
          <CardDescription className="min-h-10">{b.description}</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <InfoIcon className="size-4" />
            {b.questionCount} questions
          </span>
          <span>{b.minutes} min</span>
          <span>Pass at {b.passPercent}%</span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium">Your readiness</span>
            <span className="text-sm tabular-nums text-muted-foreground">
              {ready}/{b.topics.length} topic checks
            </span>
          </div>
          <Progress value={pct} aria-label={`${ready} of ${b.topics.length} related topic checks passed`} />
          <ul className="grid gap-1.5">
            {b.topics.map((t) => (
              <li key={t.id} className="flex min-w-0 items-center gap-2 text-sm">
                {t.passed ? (
                  <CircleCheckIcon className="size-4 shrink-0 text-primary" aria-label="Check passed" />
                ) : (
                  <CircleIcon className="size-4 shrink-0 text-muted-foreground/50" aria-label="Not passed yet" />
                )}
                <span className={cn("truncate", !t.passed && "text-muted-foreground")}>{t.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>

      <CardFooter className="mt-auto flex-col items-stretch gap-2">
        <div className="flex min-h-9 items-center">
          {b.status === "passed" ? (
            <span className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary/10 text-sm font-medium text-primary">
              <VerifiedTick className="size-4" />
              Badge earned
            </span>
          ) : b.status === "scheduled" ? (
            <span className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-warning/10 text-sm font-medium text-warning">
              <ClockIcon className="size-4" />
              Test scheduled
            </span>
          ) : applied ? (
            <WithdrawBadgeButton applicationId={b.applicationId!} className="w-full" />
          ) : (
            <ApplyBadgeButton slug={b.slug} name={b.name} className="w-full" />
          )}
        </div>
        <div className="min-h-10 space-y-1 text-xs text-muted-foreground">
          {applied && <p>Applied. Your test opens in the Test App.</p>}
          {b.roadmapSlug && b.status !== "passed" && (
            <Link href={`/student/roadmap?r=${b.roadmapSlug}`} className="underline-offset-4 hover:underline">
              Prepare on the {b.roadmapTitle ?? "roadmap"} roadmap
            </Link>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
