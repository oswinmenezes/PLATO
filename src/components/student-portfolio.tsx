"use client";

import { useState } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import {
  BarChart,
  Bar,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  LabelList,
} from "recharts";
import { ActivityHeatmap } from "@/components/heatmap";
import { AchievementBadge } from "@/components/achievement-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { activityByWeekday } from "@/modules/gamification/activity";
import { BADGES } from "@/modules/gamification/badges";
import type { Portfolio } from "@/modules/gamification/discovery";

const blue = "#82B7F9",
  purple = "#B297F6",
  orange = "#FFBF89";
const tooltip = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 10 },
  itemStyle: { color: "var(--foreground)" },
};
const panel = "min-w-0 rounded-xl border p-4";
const number = (value?: number | null) => (value == null ? "—" : value.toLocaleString("en-IN"));
const rank = (value?: number | null) => (value ? "#" + number(value) : "—");

function Metrics({ values }: { values: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {values.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ActivityRadar({ card }: { card: Portfolio }) {
  const github = card.github?.stats?.calendar,
    leetcode = card.leetcode?.stats?.calendar;
  const gh = activityByWeekday(github, card.today),
    lc = activityByWeekday(leetcode, card.today);
  const data = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => ({
    day,
    GitHub: gh[i],
    LeetCode: lc[i],
    PLATO: card.activeDays?.[i] ?? 0,
  }));
  return (
    <section className={panel}>
      <h3 className="font-semibold">Active days by weekday</h3>
      <p className="mt-1 text-xs text-muted-foreground">Past year · days with XP or coding activity</p>
      {data.some((row) => row.GitHub || row.LeetCode || row.PLATO) ? (
        <ResponsiveContainer height={238}>
          <RadarChart data={data} outerRadius="71%">
            <PolarGrid stroke="var(--border)" />
            <PolarAngleAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <Tooltip {...tooltip} />
            <Legend
              iconSize={8}
              iconType="circle"
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value) => <span className="text-foreground">{value}</span>}
            />
            {card.activeDays && (
              <Radar
                isAnimationActive={false}
                dataKey="PLATO"
                fill={purple}
                stroke={purple}
                strokeWidth={2}
                fillOpacity={0.22}
              />
            )}
            {github && (
              <Radar
                isAnimationActive={false}
                dataKey="GitHub"
                fill={blue}
                stroke={blue}
                strokeWidth={2}
                fillOpacity={0.2}
              />
            )}
            {leetcode && (
              <Radar
                isAnimationActive={false}
                dataKey="LeetCode"
                fill={orange}
                stroke={orange}
                strokeWidth={2}
                fillOpacity={0.16}
              />
            )}
          </RadarChart>
        </ResponsiveContainer>
      ) : (
        <p className="py-8 text-muted-foreground">No activity recorded in the past year.</p>
      )}
    </section>
  );
}

function Breakdown({ card }: { card: Portfolio }) {
  const solved = card.leetcode?.stats?.solved;
  const languages = card.github?.stats?.languages ?? [];
  return (
    <section className={panel}>
      <h3 className="font-semibold">LeetCode problems solved</h3>
      {solved ? (
        <ResponsiveContainer height={118}>
          <BarChart
            layout="vertical"
            margin={{ right: 35 }}
            data={[
              { name: "Easy", count: solved.easy, fill: blue },
              { name: "Medium", count: solved.medium, fill: purple },
              { name: "Hard", count: solved.hard, fill: orange },
            ]}
          >
            <YAxis
              width={58}
              type="category"
              dataKey="name"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
            />
            <XAxis type="number" hide />
            <Tooltip {...tooltip} cursor={false} />
            <Bar
              dataKey="count"
              name="Solved"
              maxBarSize={16}
              radius={[0, 5, 5, 0]}
              isAnimationActive={false}
            >
              <LabelList dataKey="count" position="right" fill="var(--foreground)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <p className="my-4 text-muted-foreground">No verified LeetCode data yet.</p>
      )}
      <h3 className="mt-3 border-t pt-3 font-semibold">Top GitHub languages</h3>
      {languages.length ? (
        <ul className="mt-2 space-y-2">
          {languages.slice(0, 4).map(({ name, repos }, i) => (
            <li key={name} className="grid grid-cols-[6rem_1fr_3.5rem] items-center gap-2 text-xs">
              <span className="truncate" title={name}>
                {name}
              </span>
              <span className="h-2 rounded-full bg-muted">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: (100 * repos) / Math.max(1, ...languages.map((l) => l.repos)) + "%",
                    background: [purple, blue, orange, "#A1DCCB"][i],
                  }}
                />
              </span>
              <span className="text-right">
                {repos} {repos === 1 ? "repo" : "repos"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted-foreground">No languages reported yet.</p>
      )}
    </section>
  );
}

function Activity({ card }: { card: Portfolio }) {
  const gh = card.github?.stats,
    lc = card.leetcode?.stats;
  return (
    <div className="grid min-w-0 gap-4">
      {(["GitHub", "LeetCode"] as const).map((platform) => {
        const github = platform === "GitHub",
          account = github ? card.github : card.leetcode;
        const calendar = github ? gh?.calendar : lc?.calendar;
        return (
          <section key={platform} className={panel}>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">{platform}</h3>
              {account?.handle && (
                <a
                  className="flex items-center gap-1 break-all hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    (github ? "https://github.com/" : "https://leetcode.com/u/") +
                    encodeURIComponent(account.handle)
                  }
                >
                  @{account.handle}
                  <ArrowUpRight className="size-4" />
                </a>
              )}
            </div>
            {account?.stats ? (
              <>
                <Metrics
                  values={
                    github
                      ? [
                          ["Public repos", number(gh?.repos)],
                          ["Stars", number(gh?.stars)],
                          ["GitHub followers", number(gh?.followers)],
                          ["Contributions", number(gh?.contributions)],
                        ]
                      : [
                          ["Problems solved", number(lc?.solved.all)],
                          ["Global rank", rank(lc?.ranking)],
                          ["Contest rating", number(lc?.contest?.rating)],
                          ["Contests", number(lc?.contest?.attended)],
                        ]
                  }
                />
                <div className={github ? "mt-5 [--heatmap:#72AEFB]" : "mt-5 [--heatmap:#B297F6]"}>
                  {calendar ? (
                    <ActivityHeatmap
                      calendar={calendar}
                      end={card.today}
                      unit={github ? "contribution" : "submission"}
                    />
                  ) : (
                    <p className="text-muted-foreground">No activity calendar available.</p>
                  )}
                </div>
                {account.fetchedAt && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Last synced {account.fetchedAt.slice(0, 10)}
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">No verified {platform} stats available.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Projects({ card }: { card: Portfolio }) {
  const [limit, setLimit] = useState(6);
  const projects = card.github?.stats?.projects ?? [];
  if (!projects.length)
    return (
      <p className="rounded-xl border p-6 text-center text-muted-foreground">
        No public projects synced from GitHub yet.
      </p>
    );
  return (
    <section>
      <h3 className="font-semibold">Public GitHub projects ({projects.length})</h3>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {projects.slice(0, limit).map((p) => (
          <li key={p.name} className="min-w-0">
            <a
              href={p.url || undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full flex-col gap-2 rounded-xl border p-4 [&[href]]:hover:bg-muted/50"
            >
              <span className="flex items-start justify-between gap-2 font-semibold break-all">
                {p.name}
                {p.url && <ArrowUpRight className="size-4 shrink-0" />}
              </span>
              {p.description && (
                <span className="line-clamp-3 break-words text-muted-foreground">{p.description}</span>
              )}
              <span className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-xs">
                {p.language && <Badge variant="secondary">{p.language}</Badge>}
                {p.category}
                <span className="ml-auto flex items-center gap-1">
                  <Star className="size-3" />
                  {p.stars}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {projects.length > limit && (
        <Button variant="outline" className="mt-4" onClick={() => setLimit(limit + 6)}>
          Show more projects
        </Button>
      )}
    </section>
  );
}

export default function StudentPortfolio({ card }: { card: Portfolio }) {
  const ranks = card.codingRanks;
  return (
    <Tabs defaultValue="overview" className="min-w-0 gap-4">
      <TabsList className="grid h-10 w-full grid-cols-3">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="activity">Activity</TabsTrigger>
        <TabsTrigger value="projects">Projects</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="grid min-w-0 gap-4">
        <section className={panel}>
          <h3 className="mb-3 font-semibold">PLATO rankings</h3>
          <Metrics
            values={[
              ["Overall XP", rank(card.rank)],
              ["LeetCode solved", rank(ranks?.dsa)],
              ["GitHub activity", rank(ranks?.github_contributions)],
              ["GitHub stars", rank(ranks?.github_stars)],
            ]}
          />
        </section>
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <ActivityRadar card={card} />
          <Breakdown card={card} />
        </div>
        <section className={panel}>
          <h3 className="mb-3 font-semibold">Badges &amp; verified skills</h3>
          <div className="flex flex-wrap items-center gap-3">
            {card.badges.map((b) => (
              <span key={b.badge} className="flex items-center gap-1.5 text-xs">
                <AchievementBadge badge={b.badge} earnedOn={b.earned_on} />
                {BADGES.find((item) => item.key === b.badge)?.name}
              </span>
            ))}
            {card.skills.map((skill) => (
              <Badge variant="outline" key={skill}>
                {skill}
              </Badge>
            ))}
            {!card.badges.length && !card.skills.length && (
              <p className="text-muted-foreground">No badges earned yet.</p>
            )}
          </div>
        </section>
      </TabsContent>
      <TabsContent value="activity" className="min-w-0">
        <Activity card={card} />
      </TabsContent>
      <TabsContent value="projects" className="min-w-0">
        <Projects card={card} />
      </TabsContent>
    </Tabs>
  );
}
