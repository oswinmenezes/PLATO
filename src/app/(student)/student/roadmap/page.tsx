import { ArrowRightIcon, CircleAlertIcon, ClockIcon, LockIcon, MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { LessonStateBadge } from "./mastery-badge";
import { StartRoadmapButton } from "./start-roadmap-button";

export const metadata: Metadata = { title: "Roadmap · PLATO" };

const COMING_SOON = [
  { title: "Consulting", description: "Case interviews, guesstimates and business fundamentals." },
  { title: "Legal", description: "Corporate law, contracts and compliance basics." },
];

const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);

export default async function RoadmapPage() {
  const viewer = await requireStudent();
  const { available, active } = await getRoadmapOverview(await createClient(), viewer.userId);

  if (!active) {
    return (
      <>
        <PageHeader title="Choose your roadmap" description="A step-by-step path through what placement tests and interviews cover." />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {available.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapIcon className="size-5" />
                </span>
                <CardTitle>{r.title}</CardTitle>
                <CardDescription>{r.description}</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {r.lessons} lessons · about {r.hours} hours · each lesson ends with a short topic check
              </CardContent>
              <CardFooter>
                <StartRoadmapButton roadmapId={r.id} />
              </CardFooter>
            </Card>
          ))}
          {COMING_SOON.map((r) => (
            <Card key={r.title} className="opacity-70">
              <CardHeader>
                <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <LockIcon className="size-5" />
                </span>
                <CardTitle>{r.title}</CardTitle>
                <CardDescription>{r.description}</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">Coming soon. We&apos;re building it with domain experts.</CardContent>
            </Card>
          ))}
        </div>
      </>
    );
  }

  const openMilestone = active.milestones.find((m) => m.done < m.lessons.length) ?? active.milestones[0];

  return (
    <>
      <PageHeader title={active.title} description="Pass a lesson's topic check to complete it. Already know a topic? Take the check straight away." />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your progress</CardTitle>
            <CardDescription>
              {active.completed} of {active.total} lessons complete
            </CardDescription>
            <CardAction className="text-2xl font-semibold tabular-nums">{active.percent}%</CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Progress value={active.percent} aria-label={`${active.percent}% of the roadmap complete`} />
            {active.next ? (
              <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Up next</p>
                  <p className="font-medium">{active.next.title}</p>
                </div>
                <Button asChild>
                  <Link href={`/student/roadmap/${active.next.id}`}>
                    Continue
                    <ArrowRightIcon />
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="text-sm">You&apos;ve completed every lesson. Keep your topics fresh by retaking checks.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CircleAlertIcon className="size-4 text-destructive" />
              Topics to revise
            </CardTitle>
            <CardDescription>From your topic checks. Quizzes and mock interviews will add to this.</CardDescription>
          </CardHeader>
          <CardContent>
            {active.weak.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing weak right now.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {active.weak.slice(0, 5).map((w) => (
                  <li key={w.topicId} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{w.name}</span>
                    {w.lessonId && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/student/roadmap/${w.lessonId}`}>Revise</Link>
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent>
          <Accordion type="multiple" defaultValue={[openMilestone.id]}>
            {active.milestones.map((m) => (
              <AccordionItem key={m.id} value={m.id}>
                <AccordionTrigger className="hover:no-underline">
                  <span className="flex min-w-0 flex-1 flex-col gap-1 text-left sm:flex-row sm:items-center sm:gap-3">
                    <span className="font-medium">
                      {m.position}. {m.title}
                    </span>
                    <Badge variant="outline" className="w-fit tabular-nums" aria-label={`${m.done} of ${m.lessons.length} lessons complete`}>
                      {m.done}/{m.lessons.length}
                    </Badge>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="mb-3 text-muted-foreground">{m.description}</p>
                  <ul className="divide-y rounded-lg border">
                    {m.lessons.map((l) => (
                      <li key={l.id}>
                        <Link
                          href={`/student/roadmap/${l.id}`}
                          className="flex items-center gap-3 p-3 no-underline! transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                        >
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs tabular-nums">
                            {l.position}
                          </span>
                          <span className="min-w-0 flex-1 truncate">{l.title}</span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <ClockIcon className="size-3" />
                            {minutes(l.estMinutes)}
                          </span>
                          <LessonStateBadge done={l.done} mastery={l.mastery} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </>
  );
}
