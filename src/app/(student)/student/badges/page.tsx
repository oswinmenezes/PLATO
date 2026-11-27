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
  ShieldCheckIcon,
  TerminalIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCollection } from "@/components/achievement-badges";
import { PageHeader } from "@/components/dashboard-shell";
import { IconBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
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
          <CardTitle>Achievements</CardTitle>
          <CardDescription>Earned automatically from real activity. Hover a badge to see what it&apos;s for.</CardDescription>
        </CardHeader>
        <CardContent>
          <BadgeCollection badges={xp.badges} tz={viewer.timezone} />
        </CardContent>
      </Card>

      <Alert>
        <MonitorIcon />
        <AlertTitle>Skill badge tests run in the Plato Test App</AlertTitle>
        <AlertDescription>
          Each badge is earned by passing a timed MCQ test in the Plato Test App for Windows, which is coming soon. Apply now and
          we&apos;ll notify you when your test opens. Passing the related topic checks on the roadmap is the best preparation.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {badges.map((b) => (
          <SkillBadgeCard key={b.slug} badge={b} />
        ))}
      </div>
    </>
  );
}

function SkillBadgeCard({ badge: b }: { badge: SkillBadge }) {
  const Icon = ICONS[b.icon] ?? ShieldCheckIcon;
  const ready = b.topics.filter((t) => t.passed).length;
  const pct = b.topics.length ? Math.round((ready / b.topics.length) * 100) : 0;
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </span>
        <CardTitle>{b.name}</CardTitle>
        <CardDescription>{b.description}</CardDescription>
        <CardAction>
          {b.status === "passed" && (
            <IconBadge label={`${b.name} badge earned`}>
              <ShieldCheckIcon />
            </IconBadge>
          )}
          {(b.status === "applied" || b.status === "scheduled") && (
            <IconBadge label={b.status === "applied" ? "Applied: waiting for the test to open" : "Test scheduled"} variant="outline" className="border-warning text-warning">
              <ClockIcon />
            </IconBadge>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4 text-sm">
        <p className="flex items-center gap-2 text-muted-foreground">
          <InfoIcon className="size-4" />
          {b.questionCount} questions · {b.minutes} min · pass at {b.passPercent}%
        </p>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between">
            <span className="font-medium">Your readiness</span>
            <span className="tabular-nums text-muted-foreground">
              {ready}/{b.topics.length} topic checks
            </span>
          </div>
          <Progress value={pct} aria-label={`${ready} of ${b.topics.length} related topic checks passed`} />
          <ul className="flex flex-col gap-1">
            {b.topics.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-muted-foreground">
                {t.passed ? (
                  <CircleCheckIcon className="size-3.5 text-primary" aria-label="Check passed" />
                ) : (
                  <CircleIcon className="size-3.5" aria-label="Not passed yet" />
                )}
                {t.name}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        {b.status === "applied" && b.applicationId ? (
          <>
            <WithdrawBadgeButton applicationId={b.applicationId} />
            <span className="text-xs text-muted-foreground">Applied. Your test opens in the Test App.</span>
          </>
        ) : b.status === "passed" ? (
          <span className="text-sm font-medium text-primary">Badge earned</span>
        ) : b.status === "scheduled" ? (
          <span className="text-sm">Test scheduled in the Plato Test App.</span>
        ) : (
          <ApplyBadgeButton slug={b.slug} name={b.name} />
        )}
        {b.roadmapSlug && b.status !== "passed" && (
          <Link href={`/student/roadmap?r=${b.roadmapSlug}`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Prepare on the {b.roadmapTitle ?? ""} roadmap
          </Link>
        )}
      </CardFooter>
    </Card>
  );
}
