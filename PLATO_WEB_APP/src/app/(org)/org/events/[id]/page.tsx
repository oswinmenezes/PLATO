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

const DEMO_ASSESSMENT = {
  pass: 98,
  fail: 42,
  absent: 8,
  scoreBins: [
    { range: "0-10", count: 2 },
    { range: "11-20", count: 6 },
    { range: "21-30", count: 10 },
    { range: "31-40", count: 16 },
    { range: "41-50", count: 24 },
    { range: "51-60", count: 28 },
    { range: "61-70", count: 22 },
    { range: "71-80", count: 18 },
    { range: "81-90", count: 14 },
    { range: "91-100", count: 8 },
  ],
  collegePerformance: [],
  topicAccuracy: [
    { topic: "Quantitative Aptitude", accuracy: 74 },
    { topic: "Logical Reasoning", accuracy: 69 },
    { topic: "Verbal Ability", accuracy: 78 },
    { topic: "Data Structures", accuracy: 62 },
    { topic: "SQL / DBMS", accuracy: 67 },
  ],
  funnel: [
    { stage: "Registered", count: 148 },
    { stage: "Assessed", count: 140 },
    { stage: "Qualified", count: 98 },
    { stage: "Shortlisted", count: 35 },
  ],
  leaderboard: [
    { rank: 1, name: "Aarav S.", college: "Your college (Demo)", score: 96 },
    { rank: 2, name: "Diya R.", college: "Summit University", score: 94 },
    { rank: 3, name: "Karthik M.", college: "Northview Engineering College", score: 91 },
    { rank: 4, name: "Sneha P.", college: "Your college (Demo)", score: 89 },
    { rank: 5, name: "Rohan K.", college: "Lakefield College of Engg.", score: 87 },
  ],
};

export default async function OrgEventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireOrgStaff();
  const supabase = await createClient();
  const isDemo = id.startsWith("demo-event-");
  const data = !isDemo && /^[0-9a-f-]{36}$/i.test(id) ? await getManagedEvent(supabase, id) : null;
  const demo = isDemo ? {
    event: {
      id,
      title: id === "demo-event-1" ? "Aptitude Assessment - Batch 2026" : id === "demo-event-2" ? "Expert Talk: Careers in Cloud" : "Hackathon Announcement: Build for Placements",
      description: "",
      kind: (id === "demo-event-1" ? "mcq_contest" : "other") as any,
      owner_type: "platform" as const,
      mode: (id === "demo-event-3" ? "offline" : "online") as any,
      location: id === "demo-event-3" ? "Main Auditorium" : null,
      join_url: null,
      starts_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      ends_at: new Date(Date.now() - 86400000 * 3 + 7200000).toISOString(),
      registration_closes_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      capacity: 200,
      registered_count: 148,
      status: "published" as const,
      results_published_at: id === "demo-event-1" ? new Date(Date.now() - 86400000 * 2).toISOString() : null,
    },
    participants: [
      { studentId: "d1", name: "Aarav S.", registeredAt: new Date(Date.now() - 86400000 * 5).toISOString(), result: { rank: 1, score: 96, remarks: "Excellent" } },
      { studentId: "d2", name: "Diya R.", registeredAt: new Date(Date.now() - 86400000 * 5).toISOString(), result: { rank: 2, score: 94, remarks: "Very good" } },
      { studentId: "d3", name: "Karthik M.", registeredAt: new Date(Date.now() - 86400000 * 5).toISOString(), result: { rank: 3, score: 91, remarks: null } },
      { studentId: "d4", name: "Sneha P.", registeredAt: new Date(Date.now() - 86400000 * 5).toISOString(), result: { rank: 4, score: 89, remarks: null } },
      { studentId: "d5", name: "Rohan K.", registeredAt: new Date(Date.now() - 86400000 * 4).toISOString(), result: { rank: 5, score: 87, remarks: null } },
    ],
  } : null;
  const resolved = data ?? demo;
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
      {!isDemo && event.kind === "mcq_contest" && phase === "ended" && !event.results_published_at && (
        <PublishAssessment action={publishOrgResultsAction.bind(null, event.id)} />
      )}
      <div id="event-report" className="flex flex-col gap-6">
        {isDemo && event.kind === "mcq_contest" && (
          <AssessmentAnalyticsSection
            data={DEMO_ASSESSMENT}
            title="Assessment analytics (this assessment)"
            description="Per-assessment performance for this event — how participants performed in this assessment (sample/illustrative)."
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
