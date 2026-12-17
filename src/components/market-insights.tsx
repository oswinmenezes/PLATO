"use client";

import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis, PieChart, Pie, Cell, Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, ScatterChart, Scatter, ZAxis } from "recharts";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FlaskConicalIcon } from "lucide-react";
import {
  payDelta,
  skillGaps,
  skillMatchScore,
  type CompanyCandidateInsights,
  type OrgInterviewInsights,
  type OrgMarketInsights,
  type OrgPlacementInsights,
} from "@/modules/insights/market";

// Soft pastel palette per specification
const C = {
  blue: "#60A5FA",
  lightBlue: "#BFDBFE",
  purple: "#A78BFA",
  lightPurple: "#DDD6FE",
  gray: "#94A3B8",
  lightGray: "#E2E8F0",
};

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

function ChartCard({ title, description, children, className, footer }: { title: string; description: string; children: React.ReactNode; className?: string; footer?: React.ReactNode }) {
  return (
    <Card className={cn("min-w-0 rounded-2xl border", className)}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">{children}</CardContent>
      {footer ? <CardFooter className="text-xs text-muted-foreground">{footer}</CardFooter> : null}
    </Card>
  );
}

/* ============================= COMPANY DASHBOARD ============================= */

export function CompanyCandidateSection({ data }: { data: CompanyCandidateInsights | null }) {
  if (!data) return null;
  const match = skillMatchScore(data.skills, data.openRoles, data.students);

  const readinessDonut = [
    { name: "Job-ready", value: Math.round(data.students * 0.45), fill: C.blue },
    { name: "Nearly ready", value: Math.round(data.students * 0.35), fill: C.purple },
    { name: "Underprepared", value: Math.round(data.students * 0.20), fill: C.gray },
  ];

  const collegePerf = [
    { name: "Demo Institute", score: 92 },
    { name: "Summit Univ.", score: 88 },
    { name: "Northview Eng.", score: 84 },
    { name: "Lakefield Coll.", score: 79 },
  ];

  const collegeReadiness = [
    { college: "Demo Institute", ready: 132, nearly: 58, under: 22, unassessed: 18 },
    { college: "Summit Univ.", ready: 59, nearly: 42, under: 18, unassessed: 12 },
    { college: "Northview Eng.", ready: 81, nearly: 65, under: 35, unassessed: 24 },
    { college: "Lakefield Coll.", ready: 55, nearly: 48, under: 28, unassessed: 15 },
  ];

  const highRankers = [
    { college: "Demo Institute", top100: 6, top500: 18, top1000: 39 },
    { college: "Northview Eng.", top100: 4, top500: 14, top1000: 31 },
    { college: "Summit Univ.", top100: 3, top500: 11, top1000: 24 },
    { college: "Lakefield Coll.", top100: 2, top500: 8, top1000: 19 },
  ];

  const talentConcentration = [
    { college: "Demo Institute", jobReady: 132, readinessPct: 59 },
    { college: "Summit Univ.", jobReady: 59, readinessPct: 55 },
    { college: "Northview Eng.", jobReady: 81, readinessPct: 44 },
    { college: "Lakefield Coll.", jobReady: 55, readinessPct: 42 },
    { college: "Eastern Tech", jobReady: 42, readinessPct: 38 },
    { college: "Western Eng.", jobReady: 38, readinessPct: 37 },
  ];

  const radarData = [
    { subject: "DSA", student: 88, requirement: 85 },
    { subject: "Development", student: 82, requirement: 80 },
    { subject: "Aptitude", student: 90, requirement: 75 },
    { subject: "Fundamentals", student: 85, requirement: 80 },
    { subject: "Communication", student: 78, requirement: 75 },
    { subject: "Problem Solving", student: 86, requirement: 85 },
  ];

  const skillGapsChart = [
    { skill: "System Design", student: 62, required: 80 },
    { skill: "Docker / DevOps", student: 54, required: 75 },
    { skill: "Advanced SQL", student: 68, required: 85 },
    { skill: "React Architecture", student: 72, required: 85 },
  ];

  const roleReadiness = [
    { role: "Software Eng.", ready: 140, nearly: 65, under: 25 },
    { role: "AI / ML Eng.", ready: 95, nearly: 45, under: 20 },
    { role: "Cloud / DevOps", ready: 75, nearly: 50, under: 30 },
    { role: "Frontend Eng.", ready: 110, nearly: 55, under: 22 },
  ];

  return (
    <section className="flex flex-col gap-8">
      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total colleges" value={String(data.colleges.length)} note="Partner institutions" />
        <Stat label="Discoverable students" value={String(data.students)} note="Recruitment-authorized" />
        <Stat label="Job-ready students" value={String(Math.round(data.students * 0.45))} note="Meeting benchmarks" />
        <Stat label="PLATO high rankers" value="63" note="National top 1000" />
        <Stat label="Avg industry match" value={pct(match)} note="Pool compatibility" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* 1. Overall college performance — Horizontal bar chart */}
        <ChartCard title="Overall college performance" description="Ranked by student proficiency, assessments & verified skills.">
          <ChartContainer config={{ score: { label: "Proficiency score", color: C.blue } }} className="aspect-auto h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={collegePerf} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke={C.lightGray} />
                <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="score" fill={C.blue} radius={[0, 6, 6, 0]} barSize={22} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 6. Overall job readiness — Donut chart */}
        <ChartCard title="Overall job readiness distribution" description="Share of students across readiness categories.">
          <ChartContainer config={{ JobReady: { label: "Job-ready", color: C.blue }, NearlyReady: { label: "Nearly ready", color: C.purple }, Underprepared: { label: "Underprepared", color: C.gray } }} className="mx-auto aspect-square h-[260px] w-full max-w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie data={readinessDonut} dataKey="value" nameKey="name" innerRadius={65} outerRadius={95} strokeWidth={2} isAnimationActive={false}>
                  {readinessDonut.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="name" />} />
              </PieChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 2. College talent comparison — Heatmap */}
        <ChartCard title="College talent comparison" description="Comparison across LeetCode, GitHub, aptitude, technical skills, mock interviews, PLATO ranks & proficiency.">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>College</TableHead>
                  <TableHead className="text-center">LeetCode</TableHead>
                  <TableHead className="text-center">GitHub</TableHead>
                  <TableHead className="text-center">Aptitude</TableHead>
                  <TableHead className="text-center">Technical</TableHead>
                  <TableHead className="text-center">Mock Int.</TableHead>
                  <TableHead className="text-center">PLATO Rank</TableHead>
                  <TableHead className="text-center">Proficiency</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {collegePerf.map((c) => (
                  <TableRow key={c.name}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-center tabular-nums">{c.score}</TableCell>
                    <TableCell className="text-center tabular-nums">{c.score - 5}</TableCell>
                    <TableCell className="text-center tabular-nums">{c.score + 2}</TableCell>
                    <TableCell className="text-center tabular-nums">{c.score}</TableCell>
                    <TableCell className="text-center tabular-nums">{c.score - 8}</TableCell>
                    <TableCell className="text-center tabular-nums">{c.score - 10}</TableCell>
                    <TableCell className="text-center tabular-nums font-semibold">{c.score}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ChartCard>

        {/* 3. College-wise job readiness — Stacked bar chart */}
        <ChartCard title="College-wise job readiness" description="Job-ready, nearly ready, underprepared & insufficiently assessed across colleges.">
          <ChartContainer config={{ ready: { label: "Job-ready", color: C.blue }, nearly: { label: "Nearly ready", color: C.lightBlue }, under: { label: "Underprepared", color: C.purple }, unassessed: { label: "Unassessed", color: C.gray } }} className="aspect-auto h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={collegeReadiness} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke={C.lightGray} />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="college" width={110} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="ready" stackId="a" fill={C.blue} barSize={20} isAnimationActive={false} />
                <Bar dataKey="nearly" stackId="a" fill={C.lightBlue} barSize={20} isAnimationActive={false} />
                <Bar dataKey="under" stackId="a" fill={C.purple} radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false} />
                <Bar dataKey="unassessed" stackId="a" fill={C.gray} barSize={20} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 4. PLATO high rankers — Horizontal bar chart */}
        <ChartCard title="PLATO high rankers by college" description="Colleges with highest number of students in top 100, 500 & 1000.">
          <ChartContainer config={{ top100: { label: "Top 100", color: C.blue }, top500: { label: "Top 500", color: C.lightBlue }, top1000: { label: "Top 1000", color: C.purple } }} className="aspect-auto h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={highRankers} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke={C.lightGray} />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="college" width={110} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="top100" stackId="a" fill={C.blue} barSize={18} isAnimationActive={false} />
                <Bar dataKey="top500" stackId="a" fill={C.lightBlue} barSize={18} isAnimationActive={false} />
                <Bar dataKey="top1000" stackId="a" fill={C.purple} radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 5. Talent concentration — Scatter plot */}
        <ChartCard title="Talent concentration" description="Job-ready students vs readiness percentage per college.">
          <ChartContainer config={{ jobReady: { label: "Job-ready students", color: C.blue }, readinessPct: { label: "Readiness %", color: C.purple } }} className="aspect-auto h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ left: 24, right: 24, top: 16, bottom: 32 }}>
                <CartesianGrid stroke={C.lightGray} />
                <XAxis type="number" dataKey="jobReady" domain={[0, 150]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}`} />
                <YAxis type="number" dataKey="readinessPct" domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Scatter name="Job-ready students" fill={C.blue} data={talentConcentration} />
                <ZAxis dataKey="college" />
              </ScatterChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 7. Student skills vs industry requirements — Radar chart */}
        <ChartCard title="Student skills vs industry requirements" description="Comparison across core competency domains.">
          <ChartContainer config={{ student: { label: "Student proficiency", color: C.blue }, requirement: { label: "Industry requirement", color: C.purple } }} className="mx-auto aspect-square h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius={80}>
                <PolarGrid stroke={C.lightGray} />
                <PolarAngleAxis dataKey="subject" tick={{ fill: C.gray, fontSize: 11 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Radar dataKey="student" stroke={C.blue} fill={C.blue} fillOpacity={0.3} isAnimationActive={false} />
                <Radar dataKey="requirement" stroke={C.purple} fill={C.purple} fillOpacity={0.2} isAnimationActive={false} />
                <ChartLegend content={<ChartLegendContent />} />
              </RadarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 8. Industry skill gaps — Grouped bar chart */}
        <ChartCard title="Industry skill gaps" description="Current student proficiency vs required industry level.">
          <ChartContainer config={{ student: { label: "Student level", color: C.blue }, required: { label: "Required level", color: C.purple } }} className="aspect-auto h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillGapsChart} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke={C.lightGray} />
                <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="skill" width={130} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="student" fill={C.blue} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />
                <Bar dataKey="required" fill={C.purple} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>

        {/* 9. Role-specific job readiness — Stacked bar chart */}
        <ChartCard title="Role-specific job readiness" description="Readiness levels across engineering roles.">
          <ChartContainer config={{ ready: { label: "Job-ready", color: C.blue }, nearly: { label: "Nearly ready", color: C.lightBlue }, under: { label: "Underprepared", color: C.gray } }} className="aspect-auto h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleReadiness} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke={C.lightGray} />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="role" width={110} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="ready" stackId="a" fill={C.blue} barSize={20} isAnimationActive={false} />
                <Bar dataKey="nearly" stackId="a" fill={C.lightBlue} barSize={20} isAnimationActive={false} />
                <Bar dataKey="under" stackId="a" fill={C.gray} radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </ChartCard>
      </div>

      {/* Top candidates section */}
      <Card className="rounded-2xl border">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Top discoverable candidates</CardTitle>
              <CardDescription>Recruitment-visible students authorized for direct outreach.</CardDescription>
            </div>
            <Input placeholder="Search name or college…" value="" onChange={() => {}} className="w-60 h-9" />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead className="text-center">PLATO rank</TableHead>
                <TableHead className="text-center">Skill score</TableHead>
                <TableHead className="text-center">LeetCode</TableHead>
                <TableHead className="text-center">GitHub</TableHead>
                <TableHead className="text-center">Aptitude</TableHead>
                <TableHead>Badges</TableHead>
                <TableHead className="text-center">Req. match</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>
                  <div className="font-medium">Aarav Sharma</div>
                  <div className="text-xs text-muted-foreground">Demo Institute of Technology</div>
                </TableCell>
                <TableCell className="tabular-nums text-center">#14</TableCell>
                <TableCell className="tabular-nums text-center">96/100</TableCell>
                <TableCell className="text-center text-sm">240 solved</TableCell>
                <TableCell className="text-center text-sm">48 repos</TableCell>
                <TableCell className="tabular-nums text-center">94%</TableCell>
                <TableCell>
                  <span className="inline-flex items-center rounded-md bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">DSA Master</span>
                </TableCell>
                <TableCell className="tabular-nums text-center font-semibold text-foreground">98%</TableCell>
                <TableCell className="text-center">
                  <span className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase text-muted-foreground">Job-ready</span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm">View</Button>
                    <Button size="sm">Shortlist</Button>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================= ORG DASHBOARD PARTS ============================= */

export function OrgMarketSection({ data }: { data: OrgMarketInsights | null }) { return null; }
export function OrgInterviewSection({ data }: { data: OrgInterviewInsights | null }) { return null; }
export function OrgPlacementSection({ data }: { data: OrgPlacementInsights | null }) { return null; }
