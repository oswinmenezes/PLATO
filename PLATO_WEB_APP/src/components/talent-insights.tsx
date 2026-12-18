"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, PieChart, Pie, Cell, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import React from "react";
import { scoreBins, type Insights } from "@/modules/insights/service";
import { mean, round, type Metric } from "@/modules/insights/skills";

function Section({ title, description, children, action }: { title: string; description: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export function ReportDownloadButton({ targetId, label = "Download PDF report" }: { targetId: string; label?: string }) {
  return (
    <button
      type="button"
      aria-controls={targetId}
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
    >
      {label}
    </button>
  );
}

function RankBadge({ rank }: { rank: number }) {
  const top = rank <= 3;
  if (!top) return <span className="inline-block min-w-8 text-center text-sm font-medium tabular-nums text-muted-foreground">{rank}</span>;
  return (
    <span className="inline-flex size-8 items-center justify-center rounded-full border border-foreground text-xs font-semibold tabular-nums text-foreground">
      {rank}
    </span>
  );
}

// Light, blue-purple harmonious palette (no gray/slate).
const C = {
  purple: "#c4b5fd",
  purpleMid: "#a78bfa",
  purpleDeep: "#8b5cf6",
  blue: "#93c5fd",
  blueMid: "#60a5fa",
  teal: "#99f6e4",
  tealMid: "#5eead4",
  amber: "#fcd34d",
  slate: "#c4b5fd",
};
const BLUE = "#60a5fa";
const ORANGE = "#fbbf24";

export function HighRankersSection({ data }: { data: Insights["ranks"] }) {
  if (!data) return null;
  const bandCards = [
    { label: "Top 3", value: data.bands[0], note: "Students in platform top 3" },
    { label: "4–5", value: Math.max(0, (data.bands[1]) - (data.bands[0])), note: "Students ranked 4–5" },
    { label: "6–8", value: Math.max(0, (data.bands[2]) - (data.bands[1])), note: "Students ranked 6–8" },
  ];
  const myTotal = bandCards.reduce((s, b) => s + b.value, 0);
  const bandRows = [
    { name: "Top 3", value: bandCards[0].value, fill: C.purpleMid },
    { name: "4–5", value: bandCards[1].value, fill: C.blueMid },
    { name: "6–8", value: bandCards[2].value, fill: C.tealMid },
  ];

  return (
    <Section title="PLATO college ranking" description="Active students in the top 8 on the public PLATO XP leaderboard.">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-start">
        <Card className="min-w-0 rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">College leaderboard</CardTitle>
            <CardDescription>Colleges are ranked by how many students are in the platform top 3. Equal counts share a position.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto px-4 pb-4 pt-0 sm:px-5">
            <Table className="min-w-[22rem]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Rank</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead className="w-36 text-right">Top 3 students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.colleges.map((c, index) => {
                  const isMine = c.mine;
                  return (
                    <TableRow key={c.college + index} className={isMine ? "bg-muted/50" : ""}>
                      <TableCell className="py-2.5">
                        <RankBadge rank={c.position} />
                      </TableCell>
                      <TableCell className={isMine ? "py-2.5 font-semibold" : "py-2.5 font-medium"}>
                        <span className="block">{c.college}</span>
                        {isMine && <span className="text-xs font-normal text-muted-foreground">Your college</span>}
                      </TableCell>
                      <TableCell className="py-2.5 text-right tabular-nums">{c.top3}</TableCell>
                    </TableRow>
                  );
                })}
                {!data.colleges.some((c) => c.mine) && (
                  <TableRow className="bg-muted/50">
                    <TableCell className="py-2.5"><span className="inline-flex size-8 items-center justify-center rounded-full border text-xs text-muted-foreground">—</span></TableCell>
                    <TableCell className="py-2.5 font-semibold">
                      <span className="block">Your college</span>
                      <span className="text-xs font-normal text-muted-foreground">Not in top leaderboard yet</span>
                    </TableCell>
                    <TableCell className="py-2.5 text-right tabular-nums">0</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">PLATO rank breakdown</CardTitle>
            <CardDescription>Students with equal XP share a rank, so the top 3 can include more than three students.</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="mb-4 rounded-xl border bg-muted/30 px-4 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Ranked students</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {myTotal > 0 ? `${myTotal} rankers in top 8` : "No students in PLATO top 8 yet"}
              </p>
            </div>
            <ChartContainer config={{ value: { label: "Students", color: C.blueMid } }} className="aspect-auto h-[200px] w-full">
              <BarChart data={bandRows} margin={{ left: 4, right: 16, top: 8, bottom: 0 }} barCategoryGap={20}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={44} isAnimationActive={false}>
                  {bandRows.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ChartContainer>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {bandCards.map((b) => (
                <div key={b.label} className="min-w-0 rounded-xl border px-3 py-2 text-center">
                  <p className="truncate text-[11px] font-medium text-muted-foreground">{b.label}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{b.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">{myTotal} students in the top 8.</p>
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}
export function SkillGapSection({ roles }: { roles: Insights["skillGaps"] }) {
  const [role, setRole] = React.useState(roles[0]?.role ?? "");
  if (!roles || roles.length === 0) return null;
  const current = roles.find((r) => r.role === role) ?? roles[0];
  return (
    <Section title="Student skills vs PLATO targets" description="Compare average proficiency by roadmap with PLATO’s default skill targets.">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Skill gap analysis</CardTitle>
                <CardDescription>{current.role}</CardDescription>
              </div>
              <Tabs value={role} onValueChange={setRole}>
                <TabsList className="flex flex-wrap h-auto">
                  {roles.map((r) => (
                    <TabsTrigger key={r.role} value={r.role} className="text-xs">
                      {r.role.replace(" Engineer", "")}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ student: { label: "Student average", color: BLUE }, requirement: { label: "PLATO target", color: ORANGE } }} className="mx-auto aspect-square h-[320px] w-full">
              <RadarChart data={current.rows} outerRadius="65%">
                <PolarRadiusAxis domain={[0,100]} tick={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <PolarGrid />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11 }} tickFormatter={(v: string) => v.split(" ")[0].slice(0, 10)} />
                <Radar dataKey="student" stroke={BLUE} fill={BLUE} fillOpacity={0.2} />
                <Radar dataKey="requirement" stroke={ORANGE} fill={ORANGE} fillOpacity={0.15} />
                <ChartLegend content={<ChartLegendContent />} />
              </RadarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Skill gap breakdown</CardTitle>
            <CardDescription>Student average vs requirement (percentage points).</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Skill</TableHead><TableHead className="text-right">Student avg</TableHead><TableHead className="text-right">Requirement</TableHead><TableHead className="text-right">Gap</TableHead></TableRow></TableHeader>
              <TableBody>
                {current.rows.map((r) => {
                  const gap = r.student === null ? null : round(r.requirement - r.student);
                  return (
                    <TableRow key={r.skill}>
                      <TableCell className="font-medium">{r.skill}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.student == null ? "—" : r.student + "%"}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.requirement}%</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{gap == null ? "—" : gap + " pp"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}

export function ReadinessSection({ data, accuracy }: { data: Insights["readiness"]; accuracy: Metric }) {
  const pie = [
    { name: "Job-ready", value: data.ready, fill: C.blueMid },
    { name: "Nearly ready", value: data.nearly, fill: C.purpleMid },
    { name: "Needs preparation", value: data.needs, fill: C.purpleDeep },
  ];
  const roleRows = (data.byRole ?? []).map((r) => ({ name: r.role, ready: r.ready, nearly: r.nearly, needs: r.needs }));
  const pieConfig = { "Job-ready": { label: "Job-ready", color: C.blueMid }, "Nearly ready": { label: "Nearly ready", color: C.purpleMid }, "Needs preparation": { label: "Needs preparation", color: C.purpleDeep } };
  const barConfig = { ready: { label: "Job-ready", color: C.blueMid }, nearly: { label: "Nearly ready", color: C.purpleMid }, needs: { label: "Needs preparation", color: C.purpleDeep } };
  return (
    <Section title="Job readiness" description="An average match of 90% is job-ready and 70% is nearly ready. At least four skills are required.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total evaluated" value={String(data.total)} note={data.unassessed + " awaiting more data"} />
        <Stat label="Job-ready" value={`${data.ready} (${data.total ? Math.round((data.ready / data.total) * 100) : 0}%)`} />
        <Stat label="Nearly ready" value={`${data.nearly} (${data.total ? Math.round((data.nearly / data.total) * 100) : 0}%)`} />
        <Stat label="Needs preparation" value={`${data.needs} (${data.total ? Math.round((data.needs / data.total) * 100) : 0}%)`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 rounded-2xl">
          <CardHeader><CardTitle className="text-base">Readiness overview</CardTitle><CardDescription>Overall readiness distribution.</CardDescription></CardHeader>
          <CardContent>
            <ChartContainer config={pieConfig} className="mx-auto aspect-square h-[280px] w-full max-w-full">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={65} outerRadius={95} strokeWidth={2} isAnimationActive={false}>
                  {pie.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="name" />} />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="min-w-0 rounded-2xl">
          <CardHeader><CardTitle className="text-base">Job readiness by role</CardTitle><CardDescription>Evaluated students by roadmap.</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto">
            <ChartContainer config={barConfig} className="aspect-auto w-full min-w-[20rem]" style={{ height: roleRows.length * 44 + 36 }}>
              <BarChart data={roleRows} layout="vertical" margin={{ left: 4, right: 20 }} barCategoryGap={12}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="ready" stackId="a" fill="var(--color-ready)" barSize={20} isAnimationActive={false} />
                <Bar dataKey="nearly" stackId="a" fill="var(--color-nearly)" barSize={20} isAnimationActive={false} />
                <Bar dataKey="needs" stackId="a" fill="var(--color-needs)" radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
      {accuracy != null && <p className="text-sm text-muted-foreground">Average topic check accuracy · {accuracy}%</p>}
    </Section>
  );
}

export function AssessmentAnalyticsSection({ scores, title }: { scores: number[]; title: string }) {
  const displayScores = scores.length > 0 ? scores : SAMPLE_SCORES;
  const average = mean(displayScores);
  const bins = scoreBins(displayScores);
  const isSample = scores.length === 0;
  return (
    <Section
      title={title}
      description={isSample
        ? `No published scores yet. Showing sample values: ${average}% average across ${displayScores.length} results.`
        : `${scores.length} results · Average score ${average}%`}>
      <Card>
        <CardContent>
          <ChartContainer config={{ count: { label: "Results", color: BLUE } }} className="aspect-auto h-[220px] w-full">
            <BarChart data={bins}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="range" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill={BLUE} radius={[4, 4, 0, 0]} barSize={44} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </Section>
  );
}

const SAMPLE_SCORES: number[] = [78, 85, 62, 90, 74, 88, 55, 81, 77, 69];
