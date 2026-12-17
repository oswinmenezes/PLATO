"use client";

import {
  CheckIcon,
  Code2Icon,
  CopyIcon,
  ExternalLinkIcon,
  FolderGit2Icon,
  Layers3Icon,
  RefreshCwIcon,
  StarIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { cn } from "cn";
import { ActivityHeatmap } from "@/components/heatmap";
import { toast } from "sonner";
import { PlainIconBadge, UnverifiedBadge, VerifiedTick } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type {
  CodingProfile,
  GitHubProject,
  GitHubStats,
  LeetCodeStats,
  Platform,
} from "@/modules/student/coding-profiles";
import type { ProjectCategory } from "@/modules/student/coding-stats";
import type { FormState } from "@/lib/forms";
import {
  refreshHandleAction,
  removeHandleAction,
  saveHandleAction,
  verifyHandleAction,
} from "./coding-actions";

const SITES: Record<
  Platform,
  {
    name: string;
    profileUrl: (h: string) => string;
    bioWhere: string;
    bioUrl: string;
    placeholder: string;
  }
> = {
  leetcode: {
    name: "LeetCode",
    profileUrl: (h) => `https://leetcode.com/u/${h}/`,
    bioWhere: "the Summary field of your LeetCode profile (Edit profile)",
    bioUrl: "https://leetcode.com/profile/",
    placeholder: "your LeetCode username",
  },
  github: {
    name: "GitHub",
    profileUrl: (h) => `https://github.com/${h}`,
    bioWhere: "the Bio field of your GitHub profile",
    bioUrl: "https://github.com/settings/profile",
    placeholder: "your GitHub username",
  },
};

function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<FormState>, onError?: (r: FormState) => void) =>
    start(async () => {
      const r = await fn();
      if (r.status === "error") {
        if (onError) onError(r);
        else toast.error(r.message);
      } else if (r.message) toast.success(r.message);
    });
  return { pending, run };
}

export function CodingProfiles({
  profiles,
  tz,
  belowLeetcode,
  preview = false,
}: {
  profiles: CodingProfile[];
  tz: string;
  /** Extra card rendered under LeetCode so the two columns stay balanced. */
  belowLeetcode?: ReactNode;
  preview?: boolean;
}) {
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-5 @min-[960px]:grid-cols-2">
        <div className="flex h-full min-w-0 flex-col gap-4">
          <PlatformPanel
            preview={preview}
            platform="leetcode"
            profile={profiles.find((x) => x.platform === "leetcode") ?? null}
            tz={tz}
          />
          {belowLeetcode && <div className="flex min-h-0 flex-1 flex-col gap-4">{belowLeetcode}</div>}
        </div>
        <PlatformPanel
          preview={preview}
          platform="github"
          profile={profiles.find((x) => x.platform === "github") ?? null}
          tz={tz}
        />
      </div>
    </div>
  );
}

function PlatformPanel({
  platform,
  profile,
  tz,
  preview,
}: {
  preview: boolean;
  platform: Platform;
  profile: CodingProfile | null;
  tz: string;
}) {
  const site = SITES[platform];
  const [editing, setEditing] = useState(false);
  return (
    <section
      className="@container flex min-w-0 flex-col gap-5 rounded-xl border p-4 @min-[420px]:p-5"
      aria-label={site.name}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          {site.name}
          {profile?.verifiedAt ? (
            <PlainIconBadge label={`${site.name} account verified`}>
              <VerifiedTick />
            </PlainIconBadge>
          ) : profile ? (
            <UnverifiedBadge label="Not verified yet" />
          ) : null}
        </h3>
        {preview && profile ? (
          <span className="text-sm text-muted-foreground">@{profile.handle}</span>
        ) : (
          profile && (
            <a
              href={site.profileUrl(profile.handle)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 items-center gap-1 break-all text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              {profile.handle}
              <ExternalLinkIcon className="size-3.5" />
            </a>
          )
        )}
      </div>
      {preview && !profile?.verifiedAt ? (
        <p>No sample data available.</p>
      ) : !profile || editing ? (
        <HandleForm
          platform={platform}
          initial={profile?.handle ?? ""}
          onSaved={() => setEditing(false)}
        />
      ) : profile.verifiedAt ? (
        <Verified profile={profile} tz={tz} preview={preview} />
      ) : (
        <VerifySteps profile={profile} onChange={() => setEditing(true)} />
      )}
    </section>
  );
}

function HandleForm({
  platform,
  initial,
  onSaved,
}: {
  platform: Platform;
  initial: string;
  onSaved: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | undefined>();
  const { pending, run } = useAction();
  const id = `handle-${platform}`;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        run(
          async () => {
            const r = await saveHandleAction(platform, value);
            if (r.status === "success") onSaved();
            return r;
          },
          (r) => (r.fieldErrors?.handle ? setError(r.fieldErrors.handle) : toast.error(r.message)),
        );
      }}
    >
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={id}>Username</FieldLabel>
        <div className="flex gap-2">
          <Input
            id={id}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={SITES[platform].placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
          />
          <Button type="submit" disabled={pending || !value.trim()}>
            {pending && <Spinner />}
            Save
          </Button>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </form>
  );
}

function VerifySteps({ profile, onChange }: { profile: CodingProfile; onChange: () => void }) {
  const site = SITES[profile.platform];
  const [copied, setCopied] = useState(false);
  const { pending, run } = useAction();
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-muted-foreground">
        Prove this account is yours. Your stats show here once it&apos;s verified.
      </p>
      <ol className="flex flex-col gap-3">
        <li className="flex flex-col gap-2">
          <span>1. Copy your Plato code</span>
          <div className="flex items-center gap-2">
            <code className="rounded-md border bg-muted px-2 py-1 font-mono">{profile.token}</code>
            <Button
              size="icon"
              variant="outline"
              aria-label="Copy code"
              onClick={async () => {
                await navigator.clipboard.writeText(profile.token);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </Button>
          </div>
        </li>
        <li>
          2. Paste it anywhere in{" "}
          <a
            href={site.bioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4"
          >
            {site.bioWhere}
          </a>{" "}
          and save.
        </li>
        <li>3. Come back and verify. You can remove the code afterwards.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => run(() => verifyHandleAction(profile.platform))}>
          {pending ? <Spinner /> : <VerifiedTick />}
          Verify
        </Button>
        <Button variant="outline" onClick={onChange} disabled={pending}>
          Change username
        </Button>
        <Button
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => removeHandleAction(profile.platform))}
        >
          <Trash2Icon />
          Remove
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Verified({ profile, tz, preview }: { preview: boolean; profile: CodingProfile; tz: string }) {
  const { pending, run } = useAction();
  const s = profile.stats;
  const updated = profile.fetchedAt
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(
        new Date(profile.fetchedAt),
      )
    : null;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {profile.platform === "leetcode" && s && "solved" in s ? (
        <LeetCodeView s={s} fetchedAt={profile.fetchedAt} />
      ) : s && "repos" in s ? (
        <GitHubView s={s} fetchedAt={profile.fetchedAt} />
      ) : (
        <p className="text-sm text-muted-foreground">No stats yet. Refresh to load them.</p>
      )}
      {!preview && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => refreshHandleAction(profile.platform))}
          >
            {pending ? <Spinner /> : <RefreshCwIcon />}
            Refresh
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => removeHandleAction(profile.platform))}
          >
            <Trash2Icon />
            Remove
          </Button>
          {updated && <span className="text-xs text-muted-foreground">Updated {updated}</span>}
        </div>
      )}
    </div>
  );
}

const DIFFS = [
  { key: "easy", label: "Easy", color: "#82B7F9" },
  { key: "medium", label: "Medium", color: "#B297F6" },
  { key: "hard", label: "Hard", color: "#FFBF89" },
] as const;

/** LeetCode-style ring: one arc per difficulty (sized by LeetCode's question totals), filled by what you solved. */
function DifficultyRing({ s }: { s: LeetCodeStats }) {
  const totals = s.totals ?? {
    all: s.solved.all,
    easy: s.solved.easy,
    medium: s.solved.medium,
    hard: s.solved.hard,
  };
  const R = 52;
  const C = 2 * Math.PI * R;
  const GAP = 10;
  const shares = DIFFS.map((d) => (totals.all ? totals[d.key] / totals.all : 1 / 3));
  const arcs = DIFFS.map((d, i) => {
    const start = shares.slice(0, i).reduce((a, b) => a + b, 0) * C;
    const len = Math.max(0, shares[i] * C - GAP);
    const filled = totals[d.key] ? Math.min(1, s.solved[d.key] / totals[d.key]) * len : 0;
    return { ...d, start, len, filled };
  });
  return (
    <div className="flex flex-col items-center gap-5 @min-[360px]:flex-row @min-[440px]:gap-8">
      <div className="relative size-36 shrink-0 @min-[420px]:size-40">
        <svg viewBox="0 0 128 128" className="size-full -rotate-90" aria-hidden>
          {arcs.map((a) => (
            <g key={a.key}>
              <circle
                cx="64"
                cy="64"
                r={R}
                fill="none"
                style={{ stroke: a.color, strokeOpacity: 0.18 }}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${a.len} ${C - a.len}`}
                strokeDashoffset={-a.start}
              />
              {a.filled > 0 && (
                <circle
                  cx="64"
                  cy="64"
                  r={R}
                  fill="none"
                  style={{ stroke: a.color }}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${a.filled} ${C - a.filled}`}
                  strokeDashoffset={-a.start}
                />
              )}
            </g>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">
            {s.solved.all.toLocaleString("en-IN")}
          </span>
          <span className="text-xs text-muted-foreground">
            {s.totals?.all ? `of ${s.totals.all.toLocaleString("en-IN")} solved` : "Solved"}
          </span>
        </div>
      </div>
      <ul className="w-full min-w-0 divide-y" aria-label="Solved by difficulty">
        {DIFFS.map((d) => (
          <li key={d.key} className="flex items-center justify-between gap-3 py-3 text-sm">
            <span className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: d.color }} />
              {d.label}
            </span>
            <span className="font-semibold tabular-nums">
              {s.solved[d.key].toLocaleString("en-IN")}
              {!!s.totals?.[d.key] && (
                <span className="text-xs font-normal text-muted-foreground">
                  {" "}
                  / {s.totals[d.key].toLocaleString("en-IN")}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LeetCodeView({ s, fetchedAt }: { s: LeetCodeStats; fetchedAt: string | null }) {
  const hasCalendar = s.calendar && Object.keys(s.calendar).length > 0;
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <DifficultyRing s={s} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-y py-5 tabular-nums @min-[550px]:grid-cols-4">
        {[
          ["Contest rating", s.contest?.rating?.toLocaleString("en-IN") ?? "—"],
          ["Contests attended", s.contest?.attended ?? 0],
          ["Global rank", s.ranking ? "#" + s.ranking.toLocaleString("en-IN") : "—"],
          [
            "Current streak",
            s.streak === undefined ? "—" : s.streak + " " + (s.streak === 1 ? "day" : "days"),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="min-w-0 space-y-3">
        <h4 className="text-sm font-medium">Submission activity</h4>
        {s.calendar && (hasCalendar || fetchedAt) ? (
          <ActivityHeatmap
            calendar={s.calendar}
            end={fetchedAt ?? Object.keys(s.calendar).sort().at(-1)!}
            unit="submission"
            summary={{ activeDays: s.activeDays }}
          />
        ) : (
          <p className="text-xs text-muted-foreground">Refresh to load your submission heatmap.</p>
        )}
      </section>
    </div>
  );
}

/** Hue-free chips built from semantic tokens: shade, never hue, carries the category. */
const CATEGORY_STYLE: Record<ProjectCategory, string> = {
  Web: "bg-primary/10 text-foreground",
  "Data & ML": "bg-foreground/15 text-foreground",
  Mobile: "bg-secondary text-foreground",
  DevOps: "bg-muted text-foreground",
  Systems: "bg-accent text-accent-foreground",
  Games: "border bg-background text-foreground",
  Other: "bg-muted text-muted-foreground",
};

function SectionTitle({
  icon: Icon,
  children,
  aside,
}: {
  icon: LucideIcon;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h4 className="flex items-center gap-1.5 text-sm font-medium">
        <Icon className="size-4 text-muted-foreground" />
        {children}
      </h4>
      {aside}
    </div>
  );
}

function GitHubView({ s, fetchedAt }: { s: GitHubStats; fetchedAt: string | null }) {
  const days = s.calendar ? Object.keys(s.calendar).length : 0;
  const end = fetchedAt ?? (days ? Object.keys(s.calendar!).sort().at(-1)! : undefined);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Public repos" value={s.repos} />
        <Stat label="Stars earned" value={s.stars} />
        <Stat label="Followers" value={s.followers} />
      </div>

      <section className="flex min-w-0 flex-col gap-2">
        <SectionTitle icon={Layers3Icon}>Contribution activity</SectionTitle>
        {s.calendar && days > 0 && end ? (
          <ActivityHeatmap
            calendar={s.calendar}
            end={end}
            unit="contribution"
            summary={{ total: s.contributions, activeDays: days }}
          />
        ) : (
          <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            No heatmap yet. Refresh this profile to load the past year of contributions.
          </p>
        )}
      </section>

      {s.languages.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle icon={Code2Icon}>Top languages</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {s.languages.map((l) => (
              <li
                key={l.name}
                className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-xs"
              >
                <span className="font-medium">{l.name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {l.repos} {l.repos === 1 ? "repo" : "repos"}
                </span>
                {l.stars > 0 && (
                  <span className="flex items-center gap-0.5 text-muted-foreground tabular-nums">
                    <StarIcon className="size-3" />
                    {l.stars.toLocaleString("en-IN")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.projects && s.projects.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle
            icon={FolderGit2Icon}
            aside={<span className="text-xs text-muted-foreground">{s.projects.length} projects</span>}
          >
            Projects
          </SectionTitle>
          <ul className="flex max-h-80 flex-col divide-y overflow-y-auto overscroll-contain rounded-md border pr-1">
            {s.projects.map((project) => (
              <ProjectRow key={project.name} project={project} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ProjectRow({ project: p }: { project: GitHubProject }) {
  return (
    <li>
      <a
        href={p.url || undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="flex flex-col gap-1.5 p-3 transition-colors [&[href]]:hover:bg-muted/40 @min-[440px]:flex-row @min-[440px]:items-center @min-[440px]:gap-3"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium">{p.name}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                CATEGORY_STYLE[p.category],
              )}
            >
              {p.category}
            </span>
          </span>
          {p.description && (
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{p.description}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
          {p.language && <span>{p.language}</span>}
          {p.stars > 0 && (
            <span className="flex items-center gap-1 tabular-nums">
              <StarIcon className="size-3.5" />
              {p.stars.toLocaleString("en-IN")}
            </span>
          )}
          {p.url && <ExternalLinkIcon className="size-3.5" />}
        </span>
      </a>
    </li>
  );
}
