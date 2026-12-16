"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, PieChart, Pie, Cell, Radar, RadarChart, PolarGrid, PolarAngleAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import React from "react";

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

export function HighRankersSection({ data }: { data: any }) {
  if (!data) return null;
  const bandCards = [
    { label: "Top 100", value: data.bands[0]?.count ?? 0, note: "Students in national top 100" },
    { label: "Top 500", value: Math.max(0, (data.bands[1]?.count ?? 0) - (data.bands[0]?.count ?? 0)), note: "Students ranked 101–500" },
    { label: "Above 500", value: Math.max(0, (data.bands[2]?.count ?? 0) - (data.bands[1]?.count ?? 0)), note: "Students ranked 501–1000" },
  ];
  const myTotal = bandCards.reduce((s, b) => s + b.value, 0);
  const bandRows = [
    { name: "Top 100", value: bandCards[0].value, fill: C.purpleMid },
    { name: "Top 500", value: bandCards[1].value, fill: C.blueMid },
    { name: "Above 500", value: bandCards[2].value, fill: C.tealMid },
  ];

  return (
    <Section title="PLATO college ranking" description="College ranking based on PLATO rankers (students in national top 1000).">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-start">
        <Card className="min-w-0 rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">College leaderboard</CardTitle>
            <CardDescription>Colleges ranked by number of PLATO rankers (top 1000). Your college is highlighted.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto px-4 pb-4 pt-0 sm:px-5">
            <Table className="min-w-[22rem]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Rank</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead className="w-36 text-right">No. of PLATO rankers</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.colleges.map((c: any, i: number) => {
                  const isMine = c.college.toLowerCase().includes("your college");
                  const n = i + 1;
                  return (
                    <TableRow key={c.college} className={isMine ? "bg-muted/50" : ""}>
                      <TableCell className="py-2.5">
                        <RankBadge rank={n} />
                      </TableCell>
                      <TableCell className={isMine ? "py-2.5 font-semibold" : "py-2.5 font-medium"}>
                        <span className="block">{c.college}</span>
                        {isMine && <span className="text-xs font-normal text-muted-foreground">Your college</span>}
                      </TableCell>
                      <TableCell className="py-2.5 text-right tabular-nums">{c.total}</TableCell>
                    </TableRow>
                  );
                })}
                {!data.colleges.some((c: any) => c.college.toLowerCase().includes("your college")) && (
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
            <CardTitle className="text-base">Your students' PLATO rank breakdown</CardTitle>
            <CardDescription>Distribution of your college's students across PLATO rank bands.</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="mb-4 rounded-xl border bg-muted/30 px-4 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Your college rank</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {myTotal > 0 ? `${myTotal} rankers in top 1000` : "No students in PLATO top 1000 yet"}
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
              {bandCards.map((b, i) => (
                <div key={b.label} className="min-w-0 rounded-xl border px-3 py-2 text-center">
                  <p className="truncate text-[11px] font-medium text-muted-foreground">{b.label}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{b.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">{myTotal} PLATO rankers from your college (sample data).</p>
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}
export function SkillGapSection({ roles }: { roles: any }) {
  const [role, setRole] = React.useState(roles?.[0]?.role ?? "Software Engineer");
  if (!roles || roles.length === 0) return null;
  const current = roles.find((r: any) => r.role === role) ?? roles[0];
  return (
    <Section title="Student skills vs industry requirements" description="Compare measured student proficiency against role requirements (sample/illustrative).">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Skill gap analysis</CardTitle>
                <CardDescription>Target role: {current.role}</CardDescription>
              </div>
              <Tabs value={role} onValueChange={setRole}>
                <TabsList className="flex flex-wrap h-auto">
                  {roles.map((r: any) => (
                    <TabsTrigger key={r.role} value={r.role} className="text-xs">
                      {r.role.replace(" Engineer", "")}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ student: { label: "Student average", color: BLUE }, requirement: { label: "Industry requirement", color: ORANGE } }} className="mx-auto aspect-square h-[320px] w-full">
              <RadarChart data={current.rows}>
                <ChartTooltip content={<ChartTooltipContent />} />
                <PolarGrid />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11 }} />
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
                {current.rows.map((r: any) => {
                  const gap = r.requirement - r.student;
                  return (
                    <TableRow key={r.skill}>
                      <TableCell className="font-medium">{r.skill}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.student}%</TableCell>
                      <TableCell className="text-right tabular-nums">{r.requirement}%</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{gap} pp</TableCell>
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

export function ReadinessSection({ data }: { data: any }) {
  if (!data) return null;
  const pie = [
    { name: "Job-ready", value: data.ready, fill: C.blueMid },
    { name: "Nearly ready", value: data.nearly, fill: C.purpleMid },
    { name: "Needs preparation", value: data.needs, fill: C.purpleDeep },
  ];
  const roleRows = (data.byRole ?? []).map((r: any) => ({ name: r.role, ready: r.ready, nearly: r.nearly, needs: r.needs }));
  const pieConfig = { "Job-ready": { label: "Job-ready", color: C.blueMid }, "Nearly ready": { label: "Nearly ready", color: C.purpleMid }, "Needs preparation": { label: "Needs preparation", color: C.purpleDeep } } as any;
  const barConfig = { ready: { label: "Job-ready", color: C.blueMid }, nearly: { label: "Nearly ready", color: C.purpleMid }, needs: { label: "Needs preparation", color: C.purpleDeep } } as any;
  return (
    <Section title="Job readiness" description="Readiness based on verified skills, practice, assessments, interviews, and role requirements (sample/illustrative).">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total evaluated" value={String(data.total)} note="Students (illustrative)" />
        <Stat label="Job-ready" value={`${data.ready} (${Math.round((data.ready / data.total) * 100)}%)`} />
        <Stat label="Nearly ready" value={`${data.nearly} (${Math.round((data.nearly / data.total) * 100)}%)`} />
        <Stat label="Needs preparation" value={`${data.needs} (${Math.round((data.needs / data.total) * 100)}%)`} />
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
          <CardHeader><CardTitle className="text-base">Job readiness by role</CardTitle><CardDescription>Role-specific readiness (stacked %).</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto">
            <ChartContainer config={barConfig} className="aspect-auto w-full min-w-[20rem]" style={{ height: roleRows.length * 44 + 36 }}>
              <BarChart data={roleRows} layout="vertical" margin={{ left: 4, right: 20 }} barCategoryGap={12}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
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
      <p className="text-xs text-muted-foreground">Factors: {(data.factors ?? []).join(" · ")}.</p>
    </Section>
  );
}
export function AssessmentAnalyticsSection({
  data,
  title = "Assessment analytics",
  description = "Performance across assessments organized by your organization — how your students performed across these events.",
}: {
  data: any;
  title?: string;
  description?: string;
}) {
  if (!data) return null;
  const passPie = [
    { name: "Pass", value: data.pass ?? 0, fill: C.blueMid },
    { name: "Fail", value: data.fail ?? 0, fill: C.purpleMid },
    { name: "Absent", value: data.absent ?? 0, fill: C.purple },
  ];
  const scoreBins = data.scoreBins ?? [];
  const funnel = data.funnel ?? [];
  const topicAccuracy = data.topicAccuracy ?? [];
  const leaderboard = data.leaderboard ?? [];

  return (
    <Section title={title} description={description}>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="min-w-0 rounded-2xl">
          <CardHeader><CardTitle className="text-base">Pass / fail distribution</CardTitle><CardDescription>Overall outcome across these assessments.</CardDescription></CardHeader>
          <CardContent>
            <ChartContainer config={{ Pass: { label: "Pass", color: C.blueMid }, Fail: { label: "Fail", color: C.purpleMid }, Absent: { label: "Absent", color: C.purple } }} className="mx-auto aspect-square h-[220px] max-w-full">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie data={passPie} dataKey="value" nameKey="name" innerRadius={65} outerRadius={95} strokeWidth={2} isAnimationActive={false}>
                  {passPie.map((e) => <Cell key={e.name} fill={e.fill} />)}
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="name" />} />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-2xl">
          <CardHeader><CardTitle className="text-base">Score distribution</CardTitle><CardDescription>Candidate score histogram.</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto">
            <ChartContainer config={{ count: { label: "Candidates", color: BLUE } }} className="aspect-auto h-[220px] w-full min-w-[18rem]">
              <BarChart data={scoreBins} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="range" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} width={28} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill={BLUE} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-2xl">
          <CardHeader><CardTitle className="text-base">Assessment funnel</CardTitle><CardDescription>Applicants → assessed → qualified → shortlisted.</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto">
            <ChartContainer config={{ count: { label: "Candidates", color: BLUE } }} className="aspect-auto w-full min-w-[18rem]" style={{ height: Math.max(180, funnel.length * 44 + 24) }}>
              <BarChart data={funnel} layout="vertical" margin={{ left: 4, right: 24 }}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="stage" width={90} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill={BLUE} barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-2xl">
          <CardHeader><CardTitle className="text-base">Topic-wise accuracy</CardTitle><CardDescription>Correct answer percentage by topic.</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto">
            <ChartContainer config={{ accuracy: { label: "Accuracy %", color: C.purpleMid } }} className="aspect-auto w-full min-w-[18rem]" style={{ height: Math.max(180, topicAccuracy.length * 40 + 24) }}>
              <BarChart data={topicAccuracy} layout="vertical" margin={{ left: 4, right: 24 }}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
                <YAxis type="category" dataKey="topic" width={140} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value) => <span className="font-mono font-medium tabular-nums">{value}%</span>} />} />
                <Bar dataKey="accuracy" fill={C.purpleMid} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {leaderboard.length > 0 && (
        <Card className="rounded-2xl">
          <CardHeader><CardTitle className="text-base">Top performers</CardTitle><CardDescription>Highest-scoring students across these assessments (illustrative).</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead className="w-20">Rank</TableHead><TableHead>Name</TableHead><TableHead>College</TableHead><TableHead className="text-right">Score</TableHead></TableRow></TableHeader>
              <TableBody>
                {leaderboard.map((r: any) => (
                  <TableRow key={`${r.rank}-${r.name}`}>
                    <TableCell><RankBadge rank={r.rank} /></TableCell>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.college}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.score}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Section>
  );
}
