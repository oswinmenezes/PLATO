import { PublishAssessment } from "@/components/publish-assessment";
import { publishOrgResultsAction } from "../actions";
import { ArrowLeftIcon, TrophyIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard-shell";
import { EventKindBadge } from "@/components/event-badges";
import { ReportDownloadButton, AssessmentAnalyticsSection } from "@/components/talent-insights";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireOrgStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { getManagedEvent } from "@/modules/events/service";
import { eventPhase } from "@/modules/events/state";

export const metadata: Metadata = { title: "Event · Organization · PLATO" };

function RankBadge({ rank }: { rank: number | null | undefined }) {
  if (rank == null) return <span className="text-muted-foreground">—</span>;
  if (rank > 3) return <span className="inline-block min-w-8 text-center text-sm font-medium tabular-nums text-muted-foreground">{rank}</span>;
  return (
    <span className="inline-flex size-8 items-center justify-center rounded-full border border-foreground text-xs font-semibold tabular-nums text-foreground">
      {rank}
    </span>
  );
}

export default async function OrgEventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireOrgStaff();
  const supabase = await createClient();
  const resolved = /^[0-9a-f-]{36}$/i.test(id) ? await getManagedEvent(supabase, id) : null;
  if (!resolved) notFound();
  const { event, participants } = resolved;
  const tz = viewer.timezone;
  const phase = eventPhase(event);

  const ranked = [...participants].sort((a, b) => {
    const ar = a.result?.rank ?? Number.POSITIVE_INFINITY;
    const br = b.result?.rank ?? Number.POSITIVE_INFINITY;
    if (ar !== br) return ar - br;
    const as = a.result?.score ?? Number.NEGATIVE_INFINITY;
    const bs = b.result?.score ?? Number.NEGATIVE_INFINITY;
    return bs - as;
  });

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link href="/org/events">
          <ArrowLeftIcon />
          All events
        </Link>
      </Button>

      <PageHeader
        title={event.title}
        description={`${event.registered_count} registered · ${formatDateTime(event.starts_at, tz)}`}
        actions={<div className="flex items-center gap-2"><EventKindBadge kind={event.kind} /><ReportDownloadButton targetId="event-report" label="Download PDF" /></div>}
      />
      {event.kind === "mcq_contest" && phase === "ended" && !event.results_published_at && (
        <PublishAssessment action={publishOrgResultsAction.bind(null, event.id)} />
      )}
      <div id="event-report" className="flex flex-col gap-6">
        {event.results_published_at && event.kind === "mcq_contest" && (
          <AssessmentAnalyticsSection
            scores={participants.flatMap((p) => p.result?.score == null ? [] : [p.result.score])}
            title="Assessment scores"
          />
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrophyIcon className="size-4" />
              Leaderboard & scores
            </CardTitle>
            <CardDescription>
              {event.results_published_at
                ? "Published results. Rankings are based on rank/score."
                : phase === "ended"
                  ? "Event ended. Results can be published by the organizer."
                  : "Participants and scores will appear here as results are recorded."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ranked.length === 0 ? (
              <p className="text-sm text-muted-foreground">No participants yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table className="min-w-[36rem]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20">Rank</TableHead>
                      <TableHead>Participant</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ranked.map((p) => (
                      <TableRow key={p.studentId}>
                        <TableCell><RankBadge rank={p.result?.rank ?? null} /></TableCell>
                        <TableCell>
                          <div className="font-medium">{p.name ?? "Student"}</div>
                          <div className="text-xs text-muted-foreground">Registered {formatDateTime(p.registeredAt, tz)}</div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{p.result?.score ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{p.result?.remarks ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
