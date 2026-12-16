"use client";

import { FlaskConicalIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  payDelta,
  skillGaps,
  skillMatchScore,
  type CompanyCandidateInsights,
  type OrgInterviewInsights,
  type OrgMarketInsights,
  type OrgPlacementInsights,
} from "@/modules/insights/market";

const lpa = (v: number) => `₹${Number.isInteger(v) ? v : v.toFixed(1)} LPA`;
const pct = (v: number) => `${v}%`;
const BAR = 22;
const groupedRow = (series: number) => series * (BAR + 2) + 16;
const truncate = (v: string, n = 18) => (v.length > n ? `${v.slice(0, n - 1)}…` : v);

function SampleNote({ label = "Sample data for preview." }: { label?: string }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <FlaskConicalIcon className="size-3.5" aria-hidden />
      <span>{label}</span>
    </p>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "good" | "warn" | "muted" }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {note && (
        <p className={cn("mt-1 text-xs", tone === "good" ? "text-foreground" : tone === "warn" ? "text-muted-foreground" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </div>
  );
}

function ChartCard({
  title,
  description,
  children,
  className,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">{children}</CardContent>
      {footer ? <CardFooter className="text-xs text-muted-foreground">{footer}</CardFooter> : null}
    </Card>
  );
}

function GroupedBars({
  data,
  config,
  keys,
  ariaLabel,
  unit = "%",
}: {
  data: Record<string, string | number>[];
  config: ChartConfig;
  keys: string[];
  ariaLabel: string;
  unit?: "%" | "lpa" | "count";
}) {
  const rowHeight = groupedRow(keys.length);
  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height: data.length * rowHeight + 56 }} role="img" aria-label={ariaLabel}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 36 }} barGap={2} barCategoryGap={14}>
        <CartesianGrid horizontal={false} />
        <XAxis
          type="number"
          domain={unit === "%" ? [0, 100] : [0, "auto"]}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: number) => (unit === "%" ? `${v}%` : `${v}`)}
        />
        <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tickFormatter={(v: string) => truncate(v)} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as string]?.label ?? name}</span>
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {unit === "lpa" ? lpa(Number(value)) : unit === "%" ? `${value}%` : String(value)}
                  </span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {keys.map((k) => (
          <Bar key={k} dataKey={k} fill={`var(--color-${k})`} barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

/* ---------------------------------- ORG MARKET ---------------------------------- */

const demandConfig = { demand: { label: "Share of open roles", color: "var(--chart-blue)" } } satisfies ChartConfig;
const gapConfig = {
  demand: { label: "Roles asking for it", color: "var(--chart-blue)" },
  supply: { label: "Your students with it", color: "var(--chart-orange)" },
} satisfies ChartConfig;
const payConfig = { max: { label: "CTC range (max)", color: "var(--chart-blue)" }, min: { label: "CTC range (min)", color: "var(--chart-4)" } } satisfies ChartConfig;

export function OrgMarketSection({ data }: { data: OrgMarketInsights | null }) {
  if (!data) return null;
  const match = skillMatchScore(data.skills, data.openRoles, data.students);
  const gaps = skillGaps(data.skills, data.openRoles, data.students);
  const shortfalls = gaps.filter((g) => g.gap > 0).slice(0, 4);
  const strengths = [...gaps].reverse().filter((g) => g.gap <= 0).slice(0, 4);

  const demandRows = data.skills
    .map((s) => ({ name: s.skill, demand: s.roles, roles: s.roles, avgCtcLpa: s.avgCtcLpa }))
    .sort((a, b) => b.demand - a.demand);

  const gapRows = data.skills.map((s) => ({ name: s.skill, demand: s.roles, supply: s.students }));
  const payRows = [...data.companyPay].sort((a, b) => b.ctcMaxLpa - a.ctcMaxLpa).map((c) => ({ ...c, rangeMax: c.ctcMaxLpa, rangeMin: c.ctcMinLpa }));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Job market & skill match</h2>
          <p className="text-sm text-muted-foreground">What companies on the platform hire for, what they pay, and how your students line up.</p>
        </div>
        <SampleNote />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Companies hiring" value={String(data.companiesHiring)} note={`${data.openRoles} open roles on the platform`} />
        <Stat label="Median CTC" value={lpa(data.medianCtcLpa)} note="Across open roles" />
        <Stat label="Top payer" value={data.topPayer} note="Highest listed max CTC" />
        <Stat label="Skill match" value={pct(match)} note="Coverage of in-demand skills" tone={match >= 60 ? "good" : "warn"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          title="In-demand skills"
          description="Share of open roles asking for each skill. Hover for average CTC."
          footer={<span>Based on {data.openRoles} open roles from companies registered on PLATO.</span>}
        >
          <ChartContainer config={demandConfig} className="aspect-auto w-full" style={{ height: demandRows.length * groupedRow(2) + 56 }} role="img" aria-label="In-demand skills by share of open roles">
            <BarChart data={demandRows} layout="vertical" margin={{ left: 4, right: 40 }} barCategoryGap={14}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" domain={[0, (max: number) => Math.min(100, Math.ceil((max + 6) / 10) * 10)]} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
              <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tickFormatter={(v: string) => truncate(v)} />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(value, _name, item) => (
                      <div className="flex w-full flex-col gap-0.5">
                        <div className="flex justify-between gap-4"><span className="text-muted-foreground">Roles asking</span><span className="font-mono font-medium tabular-nums">{value}%</span></div>
                        <div className="flex justify-between gap-4"><span className="text-muted-foreground">Avg CTC</span><span className="font-mono font-medium tabular-nums">{lpa(Number((item.payload as any).avgCtcLpa))}</span></div>
                      </div>
                    )}
                  />
                }
              />
              <Bar dataKey="demand" fill="var(--color-demand)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="Your students vs market demand"
          description="For each skill, the share of roles asking for it and the share of your students who have it."
          footer={<span>Student skills are self-reported profile skills (sample data).</span>}
        >
          <GroupedBars data={gapRows} config={gapConfig} keys={["demand", "supply"]} ariaLabel="Student skills versus market demand" unit="%" />
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Biggest skill gaps" description="Skills the market asks for more than your students currently have. Good targets for training.">
          {shortfalls.length === 0 ? <p className="text-sm text-muted-foreground">No major gaps detected.</p> : (
            <ul className="grid gap-3">
              {shortfalls.map((g) => (
                <li key={g.skill} className="flex items-center gap-3">
                  <TrendingDownIcon className="size-4 shrink-0 text-chart-orange" aria-hidden />
                  <span className="min-w-0 flex-1 font-medium">{g.skill}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">{g.demand}% roles · {g.supply}% students</span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
        <ChartCard title="Where your students stand out" description="Skills your students have at or above market demand. Worth highlighting to companies.">
          {strengths.length === 0 ? <p className="text-sm text-muted-foreground">No skill is ahead of demand yet.</p> : (
            <ul className="grid gap-3">
              {strengths.map((g) => (
                <li key={g.skill} className="flex items-center gap-3">
                  <TrendingUpIcon className="size-4 shrink-0 text-chart-blue" aria-hidden />
                  <span className="min-w-0 flex-1 font-medium">{g.skill}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">{g.supply}% students · {g.demand}% roles</span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
      </div>

      <ChartCard title="Who pays what" description="Companies registered on PLATO, their open roles, CTC ranges, and the skills they hire for.">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <ChartContainer config={{ rangeMax: { label: "Max CTC (LPA)", color: "var(--chart-blue)" }, rangeMin: { label: "Min CTC (LPA)", color: "var(--chart-4)" } }} className="aspect-auto w-full" style={{ height: payRows.length * groupedRow(2) + 56 }} role="img" aria-label="Company CTC ranges">
            <BarChart data={payRows} layout="vertical" margin={{ left: 4, right: 32 }} barGap={2} barCategoryGap={14}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v: number) => `₹${v}`} />
              <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tickFormatter={(v: string) => truncate(v)} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value, name) => <div className="flex w-full justify-between gap-4"><span className="text-muted-foreground">{name === "rangeMax" ? "Max CTC" : "Min CTC"}</span><span className="font-mono font-medium tabular-nums">{lpa(Number(value))}</span></div>} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="rangeMin" fill="var(--color-rangeMin)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              <Bar dataKey="rangeMax" fill="var(--color-rangeMax)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Sector</TableHead>
                  <TableHead className="text-right">Roles</TableHead>
                  <TableHead className="text-right">CTC range</TableHead>
                  <TableHead>Hiring for</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payRows.map((c) => (
                  <TableRow key={c.name}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-muted-foreground">{c.sector}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.openRoles}</TableCell>
                    <TableCell className="text-right tabular-nums">{lpa(c.ctcMinLpa)} – {lpa(c.ctcMaxLpa)}</TableCell>
                    <TableCell className="text-muted-foreground">{c.skills.join(", ")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ChartCard>
    </section>
  );
}

/* -------------------------------- COMPANY CANDIDATES ------------------------------- */

const supplyConfig = {
  roles: { label: "Your roles needing it", color: "var(--chart-blue)" },
  students: { label: "Verified students with it", color: "var(--chart-orange)" },
  applicants: { label: "Your applicants with it", color: "var(--chart-4)" },
} satisfies ChartConfig;

export function CompanyCandidateSection({ data }: { data: CompanyCandidateInsights | null }) {
  if (!data) return null;
  const match = skillMatchScore(data.skills, data.openRoles, data.students);
  const gapRows = data.skills.map((s) => {
    const app = data.applicantSupply.find((a) => a.skill === s.skill)?.applicants ?? 0;
    return { name: s.skill, roles: s.roles, students: s.students, applicants: app };
  });
  const hardToFind = [...data.skills].filter((s) => s.roles >= 40 && s.students < 20).slice(0, 3);
  const rolePayRows = data.rolePay.map((r) => ({ name: r.role, you: r.yourCtcLpa ?? 0, median: r.median, _you: r.yourCtcLpa, _p25: r.p25, _p75: r.p75 }));
  const collegeRows = [...data.colleges].sort((a, b) => b.matching - a.matching);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Candidate insights</h2>
          <p className="text-sm text-muted-foreground">How the student pool matches your roles, what the market pays, and where to recruit.</p>
        </div>
        <SampleNote />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Matching students" value={String(data.students)} note="Verified students on the platform (sample)" />
        <Stat label="Your applicants" value={String(data.applicants)} note={`Across ${data.openRoles} open roles`} />
        <Stat label="Skill match" value={pct(match)} note="Pool coverage for your role skills" tone={match >= 60 ? "good" : "warn"} />
        <Stat label="Best-fit college" value={data.topCollege} note="Most students matching your top skills" />
      </div>

      <ChartCard
        title="Skill supply for your roles"
        description="For each skill, how many of your roles need it vs. how many students/applicants have it."
        footer={hardToFind.length ? <span>Hard to find: {hardToFind.map((s) => s.skill).join(", ")}.</span> : <span>Supply based on verified student profiles (sample).</span>}
      >
        <GroupedBars data={gapRows} config={supplyConfig} keys={["roles", "students", "applicants"]} ariaLabel="Skill supply versus your role demand" unit="%" />
      </ChartCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Pay benchmark" description="Your offer vs the market median for similar roles.">
          <ChartContainer config={{ you: { label: "Your CTC", color: "var(--chart-blue)" }, median: { label: "Market median", color: "var(--chart-orange)" } }} className="aspect-auto w-full" style={{ height: rolePayRows.length * groupedRow(2) + 56 }} role="img" aria-label="Pay benchmark by role">
            <BarChart data={rolePayRows} layout="vertical" margin={{ left: 4, right: 36 }} barGap={2} barCategoryGap={14}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v: number) => `₹${v}`} />
              <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tickFormatter={(v: string) => truncate(v)} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value, name, item) => {
                const key = name as string;
                const row = item.payload as any;
                if (key === "you" && row._you == null) return <div className="flex w-full justify-between gap-4"><span className="text-muted-foreground">Your CTC</span><span className="font-mono text-muted-foreground">Not set</span></div>;
                const delta = key === "you" ? payDelta({ role: row.name, yourCtcLpa: row._you, p25: row._p25, median: row.median, p75: row._p75 }) : null;
                return <div className="flex w-full justify-between gap-4"><span className="text-muted-foreground">{key === "you" ? "Your CTC" : "Market median"}</span><span className="font-mono font-medium tabular-nums">{lpa(Number(value))}{delta != null ? ` (${delta > 0 ? "+" : ""}${delta}%)` : ""}</span></div>;
              }} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="you" fill="var(--color-you)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              <Bar dataKey="median" fill="var(--color-median)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard title="Role pay ranges (market)" description="Typical market range for each role (25th–75th percentile).">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Your CTC</TableHead>
                  <TableHead className="text-right">P25</TableHead>
                  <TableHead className="text-right">Median</TableHead>
                  <TableHead className="text-right">P75</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rolePay.map((r) => {
                  const d = payDelta(r);
                  return (
                    <TableRow key={r.role}>
                      <TableCell className="font-medium">{r.role}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.yourCtcLpa == null ? <span className="text-muted-foreground">—</span> : lpa(r.yourCtcLpa)}</TableCell>
                      <TableCell className="text-right tabular-nums">{lpa(r.p25)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {lpa(r.median)}
                        {d != null && <span className={cn("ml-1 text-xs", d >= 0 ? "text-foreground" : "text-muted-foreground")}>({d > 0 ? "+" : ""}{d}%)</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{lpa(r.p75)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Colleges that match your skill set" description="Colleges whose students list 3+ of your top role skills. Use this to target outreach.">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <ChartContainer config={{ matching: { label: "Skill-matching students", color: "var(--chart-blue)" }, ready: { label: "Placement-ready", color: "var(--chart-orange)" } }} className="aspect-auto w-full" style={{ height: collegeRows.length * groupedRow(2) + 56 }} role="img" aria-label="Colleges by matching students">
            <BarChart data={collegeRows.map((c) => ({ name: c.name, matching: c.matching, ready: c.ready }))} layout="vertical" margin={{ left: 4, right: 24 }} barGap={2} barCategoryGap={14}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="name" width={160} tickLine={false} axisLine={false} tickFormatter={(v: string) => truncate(v, 24)} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="matching" fill="var(--color-matching)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              <Bar dataKey="ready" fill="var(--color-ready)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>College</TableHead>
                  <TableHead className="text-right">Matching</TableHead>
                  <TableHead className="text-right">Ready</TableHead>
                  <TableHead className="text-right">Avg CGPA</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {collegeRows.map((c) => (
                  <TableRow key={c.name}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.matching} / {c.students}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.ready}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.avgCgpa.toFixed(1)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ChartCard>
    </section>
  );
}

/* --------------------------------- MOCK INTERVIEWS --------------------------------- */

export function OrgInterviewSection({ data }: { data: OrgInterviewInsights | null }) {
  if (!data) return null;
  const dimRows = data.dimensions.map((d) => ({ name: d.label, yours: d.yours, platform: d.platform }));
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Mock interview practice</h2>
          <p className="text-sm text-muted-foreground">How your students are practicing voice interviews and where they score vs the platform average.</p>
        </div>
        <SampleNote />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Practising students" value={String(data.practising)} note={`of ${data.students} active students`} />
        <Stat label="Sessions" value={String(data.sessions)} note="Completed voice interviews" />
        <Stat label="Avg duration" value={`${data.avgMinutes.toFixed(1)} min`} note="Per session" />
        <Stat label="Latest avg score" value={`${data.weekly[data.weekly.length - 1]?.avgScore ?? 0}/100`} note="Most recent week" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Weekly practice trend" description="Sessions completed per week and the average AI score (0–100).">
          <ChartContainer config={{ sessions: { label: "Sessions", color: "var(--chart-blue)" }, avgScore: { label: "Avg score", color: "var(--chart-orange)" } }} className="aspect-auto h-[280px] w-full" role="img" aria-label="Weekly mock interview sessions and average score">
            <LineChart data={data.weekly} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis yAxisId="left" tickLine={false} axisLine={false} width={32} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tickLine={false} axisLine={false} width={32} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line yAxisId="left" type="monotone" dataKey="sessions" stroke="var(--color-sessions)" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line yAxisId="right" type="monotone" dataKey="avgScore" stroke="var(--color-avgScore)" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard title="Score by dimension" description="Your college average vs the PLATO-wide average (AI-generated).">
          <GroupedBars data={dimRows} config={{ yours: { label: "Your college", color: "var(--chart-blue)" }, platform: { label: "Platform avg", color: "var(--chart-orange)" } }} keys={["yours", "platform"]} ariaLabel="Mock interview score dimensions" unit="%" />
        </ChartCard>
      </div>
    </section>
  );
}

/* ----------------------------------- PLACEMENTS ----------------------------------- */

// Light, distinct palette for department series.
const DEPT_COLORS = ["#93c5fd", "#c4b5fd", "#86efac", "#fcd34d", "#f9a8d4"];

export function OrgPlacementSection({ data }: { data: OrgPlacementInsights | null }) {
  if (!data || data.years.length === 0) return null;
  const [year, setYear] = useState<number>(data.years[data.years.length - 1].year);
  const current = data.years.find((y) => y.year === year) ?? data.years[data.years.length - 1];

  // stable department order by latest year's student count
  const latest = data.years[data.years.length - 1];
  const deptOrder = [...latest.departments].sort((a, b) => b.students - a.students).map((d) => d.name);
  const deptKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const deptColor = new Map(deptOrder.map((name, i) => [name, DEPT_COLORS[i % DEPT_COLORS.length]]));

  const placedByYear = data.years.map((y) => {
    const row: Record<string, string | number> = { name: String(y.year) + (y.inProgress ? " (in progress)" : "") };
    for (const d of y.departments) row[deptKey(d.name)] = d.placed;
    return row;
  });
  const placedConfig: ChartConfig = Object.fromEntries(deptOrder.map((name) => [deptKey(name), { label: name, color: deptColor.get(name)! }]));

  const pkgRows = [...current.departments]
    .sort((a, b) => b.meanLpa - a.meanLpa)
    .map((d) => ({ name: d.name, mean: d.meanLpa, median: d.medianLpa }));

  const totals = {
    students: current.departments.reduce((s, d) => s + d.students, 0),
    placed: current.departments.reduce((s, d) => s + d.placed, 0),
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Placements</h2>
          <p className="text-sm text-muted-foreground">Placement outcomes by year and department (CTC in LPA).</p>
        </div>
        <div className="flex items-center gap-3">
          <SampleNote />
          <Tabs value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <TabsList>
              {data.years.map((y) => (
                <TabsTrigger key={y.year} value={String(y.year)}>{y.year}{y.inProgress ? "*" : ""}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Placed" value={`${current.placed} / ${current.students}`} note={`${Math.round((current.placed / current.students) * 100)}% placed${current.inProgress ? " (in progress)" : ""}`} />
        <Stat label="Mean CTC" value={lpa(current.meanLpa)} note="Average package" />
        <Stat label="Median CTC" value={lpa(current.medianLpa)} note="Middle package" />
        <Stat label="Highest" value={lpa(current.highLpa)} note="Best accepted offer" />
        <Stat label="Lowest" value={lpa(current.lowLpa)} note="Lowest accepted offer" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Students placed by year" description="Placed students per department across years (same color per department).">
          <ChartContainer config={placedConfig} className="aspect-auto w-full min-w-0" style={{ height: placedByYear.length * groupedRow(deptOrder.length) + 56 }} role="img" aria-label="Students placed by year and department">
            <BarChart data={placedByYear} layout="vertical" margin={{ left: 4, right: 24 }} barGap={2} barCategoryGap={14}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {deptOrder.map((name) => (
                <Bar key={name} dataKey={deptKey(name)} fill={`var(--color-${deptKey(name)})`} barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              ))}
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard title={`Packages by department (${current.year})`} description="Mean and median CTC per department for the selected year.">
          <GroupedBars data={pkgRows} config={{ mean: { label: "Mean CTC", color: "var(--chart-blue)" }, median: { label: "Median CTC", color: "var(--chart-orange)" } }} keys={["mean", "median"]} ariaLabel={`Packages by department for ${current.year}`} unit="lpa" />
        </ChartCard>
      </div>

      <ChartCard title={`Department breakdown (${current.year})`} description="Counts and packages per department. Totals at the bottom.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Placed</TableHead>
                <TableHead className="text-right">%</TableHead>
                <TableHead className="text-right">Mean</TableHead>
                <TableHead className="text-right">Median</TableHead>
                <TableHead className="text-right">High</TableHead>
                <TableHead className="text-right">Low</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {current.departments.map((d) => (
                <TableRow key={d.name}>
                  <TableCell className="font-medium">{d.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{d.students}</TableCell>
                  <TableCell className="text-right tabular-nums">{d.placed}</TableCell>
                  <TableCell className="text-right tabular-nums">{Math.round((d.placed / d.students) * 100)}%</TableCell>
                  <TableCell className="text-right tabular-nums">{lpa(d.meanLpa)}</TableCell>
                  <TableCell className="text-right tabular-nums">{lpa(d.medianLpa)}</TableCell>
                  <TableCell className="text-right tabular-nums">{lpa(d.highLpa)}</TableCell>
                  <TableCell className="text-right tabular-nums">{lpa(d.lowLpa)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/30 font-medium">
                <TableCell>All departments</TableCell>
                <TableCell className="text-right tabular-nums">{totals.students}</TableCell>
                <TableCell className="text-right tabular-nums">{totals.placed}</TableCell>
                <TableCell className="text-right tabular-nums">{Math.round((totals.placed / totals.students) * 100)}%</TableCell>
                <TableCell className="text-right tabular-nums">{lpa(current.meanLpa)}</TableCell>
                <TableCell className="text-right tabular-nums">{lpa(current.medianLpa)}</TableCell>
                <TableCell className="text-right tabular-nums">{lpa(current.highLpa)}</TableCell>
                <TableCell className="text-right tabular-nums">{lpa(current.lowLpa)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Packages are CTC in lakhs per annum (LPA), counting each placed student&rsquo;s best accepted offer. Departments with fewer than {data.minGroupSize} placed students should be merged in real data so no one&rsquo;s package can be singled out. {current.inProgress ? "* 2026 is in progress." : ""}</p>
      </ChartCard>
    </section>
  );
}
