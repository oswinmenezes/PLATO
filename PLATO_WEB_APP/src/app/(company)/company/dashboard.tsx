"use client";
import { useMemo, useState, useTransition } from "react";
import { BriefcaseBusiness, Building2, SlidersHorizontal, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { colleges, defaults, evaluate, fmt, mean, ranked, roles, skills, type Talent } from "./talent";
import styles from "./charts.module.css";
import { saveTargets } from "./talent-actions";
import { Overview, Readiness, SkillCharts } from "./visuals";
import { Candidates } from "./candidates";

function Benchmarks({ targets }: { targets: number[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <SlidersHorizontal />
          Benchmarks
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Industry benchmarks</DialogTitle>
          <DialogDescription>
            Set the required proficiency for each skill across your company. Values range from 1 to 100%.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            start(async () => {
              const values = skills.map((key) => Number(form.get(key)));
              if (await saveTargets(values)) {
                setOpen(false);
                toast.success("Company benchmarks saved.");
              } else toast.error("Unable to save benchmarks.");
            });
          }}
        >
          {skills.map((skill, i) => (
            <label key={skill} className="flex items-center justify-between gap-2 text-sm">
              {skill}
              <Input
                className="ml-auto w-20"
                type="number"
                name={skill}
                required
                min={1}
                max={100}
                defaultValue={targets[i]}
              />
              %
            </label>
          ))}
          <p className="text-sm text-muted-foreground">
            Match averages the percentage of each target met, capped at 100% per skill. At least four
            measured skills are required. A match of 90% is job-ready and 70% is nearly ready.
          </p>
          <Button disabled={pending}>{pending ? "Saving…" : "Save benchmarks"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Filter({
  value,
  onChange,
  options,
  label,
  icon: Icon = BriefcaseBusiness,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[][];
  label: string;
  icon?: typeof BriefcaseBusiness;
}) {
  return (
    <label className="relative focus-within:ring-2 flex h-9 min-w-0 max-w-full items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{options.find((o) => o[0] === value)?.[1] ?? label}</span>
      <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
      <select
        aria-label={label}
        className="absolute inset-0 w-full cursor-pointer opacity-0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{label}</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Dashboard({ data, shortlist = false }: { data: Talent; shortlist?: boolean }) {
  const [role, setRole] = useState(""),
    [college, setCollege] = useState("");
  const targets = data.targets ?? defaults;
  const sampleRows = useMemo(() => (data.practiceRows ?? []).map((row, index) => evaluate({
    id: `practice-${index}`, name: `Sample student ${index + 1}`, collegeId: row.college, college: row.college,
    role: row.role, rank: row.rank, leetcode: null, github: null, assessment: row.assessment,
    mock: null, skills: row.skills, badges: [], saved: false, synthetic: true,
  }, targets)), [data.practiceRows, targets]);
  const chartPool = data.students.length ? data.students.map((s) => evaluate(s, targets)) : sampleRows;
  const pool = useMemo(
    () => data.students.filter((s) => !shortlist || s.saved).map((s) => evaluate(s, targets)),
    [data.students, targets, shortlist],
  );
  const choices = Array.from(
    new Map(pool.filter((s) => s.collegeId).map((s) => [s.collegeId!, s.college!])),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  const rows = pool.filter((s) => (!role || s.role === role) && (!college || s.collegeId === college));
  const groups = colleges(rows);
  const stats = [
    {
      label: "Total colleges",
      value: new Set(rows.map((s) => s.collegeId).filter(Boolean)).size,
    },
    { label: "Discoverable students", value: rows.length },
    { label: "Job-ready students", value: rows.filter((s) => s.stage === 0).length },
    { label: "PLATO high rankers (top 3)", value: rows.filter((s) => ranked(s, 3)).length },
    { label: "Avg. industry match", unit: "%", value: mean(rows.map((s) => s.match)) },
  ];
  return (
    <div className="tabular-nums @container grid min-w-0 gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {shortlist ? "Shortlisted candidates" : "Talent analytics"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {shortlist
              ? "Students saved by your recruiting team."
              : "Explore college performance and find job-ready students."}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Filter
            label="All colleges"
            icon={Building2}
            options={choices}
            value={college}
            onChange={setCollege}
          />
          <Filter label="All roles" options={roles} value={role} onChange={setRole} />
          <Benchmarks targets={targets} />
        </div>
      </header>
      {rows.some((s) => s.synthetic) && (
        <p role="status" className="rounded-lg border bg-muted/50 p-3 text-sm">
          Profiles marked “Practice data” include synthetic values for missing skills, roles or topic
          checks. Use these scores for testing only.
        </p>
      )}
      {!shortlist && (
        <>
          <div className="grid grid-cols-2 gap-3 @min-[820px]:grid-cols-5">
            {stats.map(({ label, value, unit }) => (
              <Card key={label} className="gap-2 p-4 last:col-span-2 @min-[820px]:last:col-span-1">
                <span className="text-sm text-muted-foreground">{label}</span>
                <span className="mt-auto text-2xl font-semibold tracking-tight @min-[960px]:text-3xl">
                  {fmt(value, unit)}
                </span>
              </Card>
            ))}
          </div>
          {!rows.length && (
            <p role="status" className="text-sm text-muted-foreground">
              {pool.length
                ? "No students match these filters. Try another college or role."
                : "No students have opted into recruiter discovery yet. Students can enable “Make me discoverable to recruiters” in My profile."}
            </p>
          )}
          {!pool.length && sampleRows.length > 0 && (
            <section className="grid gap-3">
              <h2 className="font-semibold">Sample talent insights</h2>
              <p className="text-sm text-muted-foreground">
                This comparison uses only generated practice scores. Candidate profiles appear after
                students opt in.
              </p>
              <Tabs defaultValue="overview" className="gap-4">
                <TabsList variant="line"><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="readiness">Readiness</TabsTrigger><TabsTrigger value="skills">Skills</TabsTrigger></TabsList>
                <TabsContent className={styles.charts} value="overview"><Overview rows={chartPool} groups={colleges(chartPool)} targets={targets} /></TabsContent>
                <TabsContent className={styles.charts} value="readiness"><Readiness rows={chartPool} groups={colleges(chartPool)} role="" /></TabsContent>
                <TabsContent className={styles.charts} value="skills"><SkillCharts rows={chartPool} targets={targets} /></TabsContent>
              </Tabs>
            </section>
          )}
          {rows.length > 0 && (
            <Tabs defaultValue="overview" className="gap-4">
              <TabsList variant="line" className="w-full justify-start gap-3 border-b pb-1">
                <TabsTrigger value="overview" className="flex-none">
                  Overview
                </TabsTrigger>
                <TabsTrigger value="readiness" className="flex-none">
                  Readiness
                </TabsTrigger>
                <TabsTrigger value="skills" className="flex-none">
                  Skills
                </TabsTrigger>
              </TabsList>
              <TabsContent className={styles.charts} value="overview">
                <Overview rows={rows} groups={groups} targets={targets} />
              </TabsContent>
              <TabsContent className={styles.charts} value="readiness">
                <Readiness rows={rows} groups={groups} role={role} />
              </TabsContent>
              <TabsContent className={styles.charts} value="skills">
                <SkillCharts rows={rows} targets={targets} />
              </TabsContent>
              <details className="text-xs leading-relaxed text-muted-foreground">
                <summary className="w-fit cursor-pointer">How these metrics work</summary>
                <p className="mt-2">
                  Roles follow active roadmaps when available. College charts require five discoverable
                  students per college in the selection. PLATO rank follows the public XP leaderboard.
                  College performance combines average measured proficiency (50%), topic check accuracy
                  (40%) and passed badges (2 points each up to 10). Both scores are required.
                </p>
                <p>
                  Proficiency uses topic mastery when available. Verbal and HR topics estimate
                  communication, logical reasoning estimates problem-solving, and math and quantitative
                  topics estimate aptitude. Missing values are excluded from averages. Open Benchmarks to
                  see match and readiness thresholds.
                </p>
              </details>
            </Tabs>
          )}
        </>
      )}
      <Candidates key={JSON.stringify([college, role, targets])} rows={rows} shortlist={shortlist} />
    </div>
  );
}
