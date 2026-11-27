import { ArrowRightIcon, CircleAlertIcon, MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { Legend, RoadmapPath } from "./roadmap-path";
import { StartRoadmapButton } from "./start-roadmap-button";

export const metadata: Metadata = { title: "Roadmap · PLATO" };

export default async function RoadmapPage({ searchParams }: PageProps<"/student/roadmap">) {
  const sp = await searchParams;
  const slug = typeof sp.r === "string" && /^[a-z0-9-]{1,60}$/.test(sp.r) ? sp.r : undefined;
  const viewer = await requireStudent();
  const { available, followingSlug, view } = await getRoadmapOverview(await createClient(), viewer.userId, slug);

  const switcher = (
    <nav aria-label="Roadmaps" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {available.map((r) => (
        <Button key={r.id} asChild size="sm" variant={view?.slug === r.slug ? "default" : "outline"} className="shrink-0">
          <Link href={`/student/roadmap?r=${r.slug}`} aria-current={view?.slug === r.slug ? "page" : undefined}>
            {r.title}
            {r.slug === followingSlug && <span className="sr-only"> (following)</span>}
          </Link>
        </Button>
      ))}
    </nav>
  );

  if (!view) {
    return (
      <>
        <PageHeader title="Roadmaps" description="Pick a career path. Each roadmap shows what to learn, in order, with free resources." />
        <div className="grid gap-4 md:grid-cols-2">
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
                {r.lessons} topics · about {r.hours} hours
              </CardContent>
              <CardFooter className="gap-2">
                <StartRoadmapButton roadmapId={r.id} label="Follow" />
                <Button asChild variant="outline">
                  <Link href={`/student/roadmap?r=${r.slug}`}>View roadmap</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={`${view.title} roadmap`} description={view.description} />
      {switcher}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{view.following ? "Your progress" : "Progress on this roadmap"}</CardTitle>
            <CardDescription>
              {view.completed} of {view.total} topics learned · {view.passed} checks passed
            </CardDescription>
            <CardAction className="text-2xl font-semibold tabular-nums">{view.percent}%</CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Progress value={view.percent} aria-label={`${view.percent}% of the roadmap learned`} />
            {!view.following ? (
              <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm">
                  {followingSlug
                    ? "You're following another roadmap. Switch to this one? Progress on shared topics carries over."
                    : "Follow this roadmap to see your next topic on the dashboard."}
                </p>
                <StartRoadmapButton roadmapId={view.id} label={followingSlug ? "Switch to this roadmap" : "Follow this roadmap"} />
              </div>
            ) : view.next ? (
              <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Up next</p>
                  <p className="font-medium">{view.next.title}</p>
                </div>
                <Button asChild>
                  <Link href={`/student/roadmap/${view.next.id}`}>
                    Continue
                    <ArrowRightIcon />
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="text-sm">Every topic is learned. Pass the remaining checks to earn XP and prove it.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CircleAlertIcon className="size-4 text-destructive" />
              Topics to revise
            </CardTitle>
            <CardDescription>From your topic checks.</CardDescription>
          </CardHeader>
          <CardContent>
            {view.weak.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing weak right now.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {view.weak.slice(0, 5).map((w) => (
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
        <CardHeader>
          <CardTitle>The path</CardTitle>
          <CardDescription>Click a topic to see what to learn. Mark it learned when you&apos;re done, or test yourself for XP.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Legend />
          <RoadmapPath milestones={view.milestones} />
        </CardContent>
      </Card>
    </>
  );
}
