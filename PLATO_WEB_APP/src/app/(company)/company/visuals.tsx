import { useState, type ReactNode } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  ScatterChart,
  Scatter,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Legend,
} from "recharts";
import { Card } from "@/components/ui/card";
import {
  counts,
  fmt,
  mean,
  roles,
  round,
  skills,
  stages,
  type College,
  type Candidate,
} from "./talent";

type Props = { rows: Candidate[]; groups: College[] };
// Same order as the readiness stages in the stacked bars, donut and keys.
const readinessColors = ["#A8D7FF", "#C4ADFA", "#FFD1A3", "#FFB9C5"];

const proficiencyPalette = {
  students: "#60A5FA",
  studentsLight: "#BFDBFE",
  required: "#A78BFA",
  requiredLight: "#DDD6FE",
};

const tip = {
  contentStyle: {
    background: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: 10,
  },
  itemStyle: { color: "var(--foreground)" },
  cursor: { fill: "var(--muted)" },
};
const split = "grid gap-4 @min-[840px]:grid-cols-2";
const short = (s: string) => (s.length > 17 ? s.slice(0, 16) + "…" : s);
function Panel({
  title,
  note,
  children,
  action,
}: {
  title: string;
  note: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="min-w-0 gap-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}
function SmallGroup() {
  return (
    <p className="m-auto py-8 text-center text-muted-foreground">
      At least five visible students per college are needed for comparison.
    </p>
  );
}
function Empty() {
  return <p className="m-auto py-12 text-center text-muted-foreground">No assessed scores available.</p>;
}
function Distribution({ rows }: { rows: Candidate[] }) {
  const data = counts(rows).map((value, i) => ({ name: stages[i], value, fill: readinessColors[i] }));
  return (
    <Panel title="Overall job readiness" note="Students by readiness level">
      <div className="relative h-44">
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <strong className="text-2xl font-semibold">{fmt(rows.length)}</strong>
          <span className="text-xs text-muted-foreground">Students</span>
        </div>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              isAnimationActive={false}
              data={data}
              dataKey="value"
              innerRadius={60}
              outerRadius={85}
              startAngle={90}
              endAngle={-270}
              cornerRadius={4}
              paddingAngle={2}
              stroke="none"
            />
            <Tooltip {...tip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="grid gap-2 text-xs">
        {data.map((d) => (
          <div key={d.name} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: d.fill }} />
            {d.name}
            <b className="ml-auto">{fmt(d.value)}</b>
            <span className="w-14 text-right text-muted-foreground">
              {fmt(rows.length ? round((100 * d.value) / rows.length) : null, "%")}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
function Ranking({ groups, high = false }: { groups: College[]; high?: boolean }) {
  const [index, setIndex] = useState(0);
  const data = groups
    .map((g) => ({ name: g.name, value: high ? g.top[index] : g.performance }))
    .filter((d) => d.value !== null)
    .sort((a, b) => b.value! - a.value!)
    .slice(0, 8);
  return (
    <Panel
      title={high ? "PLATO high rankers" : "Overall college performance"}
      note={
        high
          ? "Top 8 colleges by student count"
          : "Top 8 by proficiency, assessments and verified skills · out of 100"
      }
      action={
        high && (
          <select
            aria-label="Rank cutoff"
            className="rounded-md border bg-card p-1 text-xs"
            value={index}
            onChange={(e) => setIndex(+e.target.value)}
          >
            {[3, 5, 8].map((n, i) => (
              <option key={n} value={i}>
                Top {n}
              </option>
            ))}
          </select>
        )
      }
    >
      {data.length ? (
        <ResponsiveContainer width="100%" height={Math.max(170, data.length * 34 + 30)}>
          <BarChart layout="vertical" data={data} margin={{ right: 38 }}>
            <defs>
              <linearGradient id={high ? "rank-bars" : "score-bars"}>
                <stop offset="0%" stopColor={high ? "#EDE5FF" : proficiencyPalette.studentsLight} />
                <stop offset="100%" stopColor={high ? "#C4ADFA" : proficiencyPalette.students} />
              </linearGradient>
            </defs>
            <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 4" />
            <YAxis
              dataKey="name"
              type="category"
              width={110}
              tickFormatter={short}
              axisLine={false}
              tickLine={false}
              interval={0}
            />
            <XAxis
              type="number"
              domain={[0, high ? "auto" : 100]}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip {...tip} />
            <Bar
              isAnimationActive={false}
              dataKey="value"
              name={high ? "Students" : "Performance"}
              fill={high ? "url(#rank-bars)" : "url(#score-bars)"}
              radius={[0, 5, 5, 0]}
              maxBarSize={21}
            >
              <LabelList dataKey="value" position="right" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : groups.length ? (
        <Empty />
      ) : (
        <SmallGroup />
      )}
    </Panel>
  );
}
const comparisonScale = [
  "var(--talent-coral)",
  "var(--talent-peach)",
  "var(--talent-lilac)",
  "var(--talent-powder)",
  "var(--talent-purple)",
];

function comparisonColor(fraction: number) {
  return comparisonScale[
    Math.min(comparisonScale.length - 1, Math.floor(fraction * comparisonScale.length))
  ];
}

const readinessBands = [
  { min: 50, label: "50% and above", color: "#C4ADFA" },
  { min: 30, label: "30% to <50%", color: "#A8D7FF" },
  { min: 0, label: "Below 30%", color: "#FFD1A3" },
];

function ColorKey() {
  return (
    <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
      Weaker
      <span className="flex gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
        {comparisonScale.map((color) => (
          <span key={color} className="h-2.5 w-5" style={{ background: color }} />
        ))}
      </span>
      Stronger
    </div>
  );
}
function Heatmap({ groups }: { groups: College[] }) {
  const labels = [
    "LeetCode solved",
    "GitHub contributions",
    "Aptitude %",
    "Technical %",
    "Mock score",
    "PLATO rank",
    "Proficiency %",
  ];
  const ranges = labels.map((_, i) => {
    const values = groups.map((g) => g.metrics[i]).filter((v) => v !== null);
    return [Math.min(...values), Math.max(...values)];
  });
  return (
    <Panel
      title="College talent comparison"
      note="Column averages · lower PLATO ranks indicate stronger performance"
      action={<ColorKey />}
    >
      <div className="max-h-96 overflow-auto">
        <table className="w-full border-separate border-spacing-1 text-center text-xs">
          <thead>
            <tr>
              <th className="text-left">College</th>
              {labels.map((l) => (
                <th className="min-w-24 px-1 pb-2 font-medium text-muted-foreground" key={l}>
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.name}>
                <th className="min-w-36 pr-3 text-left font-medium">{g.name}</th>
                {g.metrics.map((v, i) => {
                  const [min, max] = ranges[i],
                    intensity =
                      min === max || v === null
                        ? 0.5
                        : i === 5
                          ? (max - v) / (max - min)
                          : (v - min) / (max - min);
                  return (
                    <td
                      key={i}
                      title={g.name + " · " + labels[i] + " " + fmt(v)}
                      className="rounded-md p-3 font-medium"
                      style={
                        v === null
                          ? {}
                          : {
                              background: comparisonColor(intensity),
                              color: "var(--talent-ink)",
                            }
                      }
                    >
                      {fmt(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
export function Overview({ groups, rows, targets }: Props & { targets: number[] }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 @min-[840px]:grid-cols-[1.25fr_1fr]">
        <Ranking groups={groups} />
        <SkillRadar data={skillData(rows, targets)} />
      </div>
      {groups.length ? (
        <>
          <Heatmap groups={groups} />
          <div className={split}>
            <Ranking high groups={groups} />
            <Panel
              title="Talent concentration"
              note="Job-ready students (horizontal) vs. share of college (vertical)"
            >
              <ResponsiveContainer height={265}>
                <ScatterChart margin={{ right: 20, top: 10 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" />
                  <XAxis type="number" dataKey="ready" name="Students" allowDecimals={false} />
                  <YAxis
                    type="number"
                    dataKey="rate"
                    name="Ready"
                    width={45}
                    domain={[0, 100]}
                    unit="%"
                  />
                  <Tooltip
                    content={({ payload }) => {
                      const g = payload?.[0]?.payload as College | undefined;
                      return g ? (
                        <div className="rounded-lg border bg-popover p-3">
                          {g.name}
                          <br />
                          {fmt(g.ready)} job-ready · {g.rate}%
                        </div>
                      ) : null;
                    }}
                  />
                  <Scatter
                    isAnimationActive={false}
                    data={groups}
                    shape={({ cx, cy, payload }) => (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={7}
                        stroke="var(--foreground)"
                        strokeOpacity={0.22}
                        strokeWidth={1.5}
                        fill={readinessBands.find((band) => payload.rate >= band.min)?.color}
                      />
                    )}
                  />
                </ScatterChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                {readinessBands.map(({ label, color }) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <span className="size-3 rounded-full" style={{ background: color }} />
                    {label}
                  </span>
                ))}
              </div>
            </Panel>
          </div>
        </>
      ) : (
        <>
          <Panel title="College talent comparison" note="Column averages">
            <SmallGroup />
          </Panel>
          <div className={split}>
            <Ranking high groups={groups} />
            <Panel title="Talent concentration" note="Job-ready students vs. share of college">
              <SmallGroup />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
function Stacked({ data }: { data: { name: string; totals: number[] }[] }) {
  return (
    <>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
        {stages.map((stage, i) => (
          <span key={stage} className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: readinessColors[i] }} />
            {stage}
          </span>
        ))}
      </div>
      <div className="max-h-96 overflow-y-auto">
        <ResponsiveContainer height={Math.max(120, 43 * data.length + 40)}>
          <BarChart data={data} layout="vertical">
            <XAxis type="number" allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={114}
              interval={0}
              tickFormatter={short}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip {...tip} />
            {stages.map((name, i) => (
              <Bar
                isAnimationActive={false}
                key={name}
                stackId="total"
                name={name}
                dataKey={"totals[" + i + "]"}
                fill={readinessColors[i]}
                maxBarSize={24}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
export function Readiness({ rows, groups, role }: Props & { role: string }) {
  const byRole = roles
    .filter(([key]) => !role || key === role)
    .map(([key, name]) => ({ name, totals: counts(rows.filter((s) => s.role === key)) }));
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 @min-[840px]:grid-cols-[1.5fr_1fr]">
        <Panel title="College-wise job readiness" note="Student counts by college">
          {groups.length ? (
            <Stacked data={groups} />
          ) : (
            <p>At least five students per college are required.</p>
          )}
        </Panel>
        <Distribution rows={rows} />
      </div>
      <Panel title="Role-specific job readiness" note="Students with an active engineering roadmap">
        <Stacked data={byRole} />
      </Panel>
    </div>
  );
}
function skillData(rows: Pick<Candidate, "skills">[], targets: number[]) {
  return skills.map((name, i) => ({
    name,
    axis: ["DSA", "Dev", "Aptitude", "Tech", "Comm.", "Logic"][i],
    current: mean(rows.map((s) => s.skills[i])),
    target: targets[i],
  }));
}
function SkillRadar({ data }: { data: ReturnType<typeof skillData> }) {
  return (
    <Panel
      title="Skills vs. industry requirements"
      note="Average proficiency vs. company targets (%)"
    >
      {data.every((d) => d.current !== null) ? (
        <ResponsiveContainer height={305}>
          <RadarChart data={data} outerRadius="74%">
            <PolarGrid stroke={proficiencyPalette.requiredLight} strokeOpacity={0.65} />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip {...tip} labelFormatter={(_, items) => items[0]?.payload?.name} />
            <Radar
              isAnimationActive={false}
              dataKey="current"
              name="Students"
              fill={proficiencyPalette.students}
              stroke={proficiencyPalette.students}
              strokeWidth={2.5}
              dot={{
                fill: proficiencyPalette.students,
                r: 3.5,
                strokeWidth: 1.5,
                stroke: "var(--card)",
              }}
              fillOpacity={0.32}
            />
            <Radar
              isAnimationActive={false}
              dataKey="target"
              name="Required"
              fill={proficiencyPalette.required}
              stroke={proficiencyPalette.required}
              strokeWidth={2.5}
              strokeDasharray="6 4"
              dot={{ fill: proficiencyPalette.required, r: 3 }}
              fillOpacity={0.13}
            />
            <Legend iconType="circle" iconSize={9} />
          </RadarChart>
        </ResponsiveContainer>
      ) : (
        <p className="m-auto py-6 text-muted-foreground">Radar requires data in all six skill areas.</p>
      )}
    </Panel>
  );
}
export function SkillCharts({ rows, targets }: { rows: Pick<Candidate, "skills">[]; targets: number[] }) {
  const data = skillData(rows, targets);
  const legend = <Legend iconType="circle" iconSize={9} />;
  const tooltip = <Tooltip {...tip} labelFormatter={(_, items) => items[0]?.payload?.name} />;
  return (
    <div className={split}>
      <SkillRadar data={data} />
      <Panel title="Industry skill gaps" note="Current and required proficiency (%)">
        <ResponsiveContainer height={305}>
          <BarChart data={data}>
            <XAxis dataKey="axis" interval={0} angle={-30} textAnchor="end" height={60} />
            <YAxis domain={[0, 100]} width={32} />
            {tooltip}
            {legend}
            <Bar
              isAnimationActive={false}
              dataKey="current"
              name="Students"
              fill={proficiencyPalette.studentsLight}
              radius={[4, 4, 0, 0]}
            />
            <Bar
              isAnimationActive={false}
              dataKey="target"
              name="Required"
              fill={proficiencyPalette.requiredLight}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
      <div className="col-span-full grid gap-2 text-sm">
        {data.map((d) => (
          <div key={d.name} className="flex flex-wrap justify-between gap-2 border-b pb-2">
            <span>{d.name}</span>
            <span className={d.current !== null && d.current < d.target ? "font-medium" : ""}>
              {fmt(d.current, "%")} / {d.target}% ·{" "}
              {d.current === null
                ? "Unassessed"
                : d.current >= d.target
                  ? "Target met"
                  : round(d.target - d.current) + " pp gap"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
