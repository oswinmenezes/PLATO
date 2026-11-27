"use client";

import { CheckIcon, CopyIcon, ExternalLinkIcon, RefreshCwIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { cn } from "cn";
import { ActivityHeatmap } from "@/components/heatmap";
import { toast } from "sonner";
import { IconBadge, UnverifiedBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { CodingProfile, GitHubStats, LeetCodeStats, Platform } from "@/modules/student/coding-profiles";
import type { FormState } from "@/lib/forms";
import { refreshHandleAction, removeHandleAction, saveHandleAction, verifyHandleAction } from "./coding-actions";

const SITES: Record<Platform, { name: string; profileUrl: (h: string) => string; bioWhere: string; bioUrl: string; placeholder: string }> = {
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

export function CodingProfiles({ profiles, tz }: { profiles: CodingProfile[]; tz: string }) {
  return (
    <div className="grid min-w-0 gap-4">
      {(["leetcode", "github"] as const).map((p) => (
        <PlatformPanel key={p} platform={p} profile={profiles.find((x) => x.platform === p) ?? null} tz={tz} />
      ))}
    </div>
  );
}

function PlatformPanel({ platform, profile, tz }: { platform: Platform; profile: CodingProfile | null; tz: string }) {
  const site = SITES[platform];
  const [editing, setEditing] = useState(false);
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-lg border p-4" aria-label={site.name}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-medium">
          {site.name}
          {profile?.verifiedAt ? (
            <IconBadge label={`${site.name} account verified`}>
              <ShieldCheckIcon />
            </IconBadge>
          ) : profile ? (
            <UnverifiedBadge label="Not verified yet" />
          ) : null}
        </h3>
        {profile && (
          <a
            href={site.profileUrl(profile.handle)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {profile.handle}
            <ExternalLinkIcon className="size-3.5" />
          </a>
        )}
      </div>
      {!profile || editing ? (
        <HandleForm platform={platform} initial={profile?.handle ?? ""} onSaved={() => setEditing(false)} />
      ) : profile.verifiedAt ? (
        <Verified profile={profile} tz={tz} />
      ) : (
        <VerifySteps profile={profile} onChange={() => setEditing(true)} />
      )}
    </section>
  );
}

function HandleForm({ platform, initial, onSaved }: { platform: Platform; initial: string; onSaved: () => void }) {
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
      <p className="text-muted-foreground">Prove this account is yours. Your stats show here once it&apos;s verified.</p>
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
          <a href={site.bioUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">
            {site.bioWhere}
          </a>{" "}
          and save.
        </li>
        <li>3. Come back and verify. You can remove the code afterwards.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => run(() => verifyHandleAction(profile.platform))}>
          {pending ? <Spinner /> : <ShieldCheckIcon />}
          Verify
        </Button>
        <Button variant="outline" onClick={onChange} disabled={pending}>
          Change username
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => run(() => removeHandleAction(profile.platform))}>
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

function Verified({ profile, tz }: { profile: CodingProfile; tz: string }) {
  const { pending, run } = useAction();
  const s = profile.stats;
  const updated = profile.fetchedAt
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(profile.fetchedAt))
    : null;
  return (
    <div className="flex flex-col gap-3">
      {profile.platform === "leetcode" && s && "solved" in s ? (
        <LeetCodeView s={s} fetchedAt={profile.fetchedAt} />
      ) : s && "repos" in s ? (
        <GitHubView s={s} fetchedAt={profile.fetchedAt} />
      ) : (
        <p className="text-sm text-muted-foreground">No stats yet. Refresh to load them.</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => refreshHandleAction(profile.platform))}>
          {pending ? <Spinner /> : <RefreshCwIcon />}
          Refresh
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => removeHandleAction(profile.platform))}>
          <Trash2Icon />
          Remove
        </Button>
        {updated && <span className="text-xs text-muted-foreground">Updated {updated}</span>}
      </div>
    </div>
  );
}

const DIFFS = [
  { key: "easy", label: "Easy", color: "var(--easy)", text: "text-easy" },
  { key: "medium", label: "Med.", color: "var(--medium)", text: "text-medium" },
  { key: "hard", label: "Hard", color: "var(--hard)", text: "text-hard" },
] as const;

/** LeetCode-style ring: one arc per difficulty (sized by LeetCode's question totals), filled by what you solved. */
function DifficultyRing({ s }: { s: LeetCodeStats }) {
  const totals = s.totals ?? { all: s.solved.all, easy: s.solved.easy, medium: s.solved.medium, hard: s.solved.hard };
  const R = 52;
  const C = 2 * Math.PI * R;
  const GAP = 6;
  const shares = DIFFS.map((d) => (totals.all ? totals[d.key] / totals.all : 1 / 3));
  const arcs = DIFFS.map((d, i) => {
    const start = shares.slice(0, i).reduce((a, b) => a + b, 0) * C;
    const len = Math.max(0, shares[i] * C - GAP);
    const filled = totals[d.key] ? Math.min(1, s.solved[d.key] / totals[d.key]) * len : 0;
    return { ...d, start, len, filled };
  });
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative size-36 shrink-0">
        <svg viewBox="0 0 128 128" className="size-full -rotate-90" aria-hidden>
          {arcs.map((a) => (
            <g key={a.key}>
              <circle cx="64" cy="64" r={R} fill="none" style={{ stroke: a.color, strokeOpacity: 0.18 }} strokeWidth="7" strokeLinecap="round"
                strokeDasharray={`${a.len} ${C - a.len}`} strokeDashoffset={-a.start} />
              {a.filled > 0 && (
                <circle cx="64" cy="64" r={R} fill="none" style={{ stroke: a.color }} strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${a.filled} ${C - a.filled}`} strokeDashoffset={-a.start} />
              )}
            </g>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">
            {s.solved.all}
            {s.totals && <span className="text-sm font-normal text-muted-foreground">/{s.totals.all}</span>}
          </span>
          <span className="text-xs text-muted-foreground">Solved</span>
        </div>
      </div>
      <ul className="grid w-full grid-cols-3 gap-2 sm:flex sm:flex-col" aria-label="Solved by difficulty">
        {DIFFS.map((d) => (
          <li key={d.key} className="flex flex-col items-center rounded-md bg-muted px-3 py-1.5 sm:flex-row sm:justify-between sm:gap-6">
            <span className={cn("text-xs font-medium", d.text)}>{d.label}</span>
            <span className="text-sm font-semibold tabular-nums">
              {s.solved[d.key]}
              {s.totals && <span className="font-normal text-muted-foreground">/{s.totals[d.key]}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LeetCodeView({ s, fetchedAt }: { s: LeetCodeStats; fetchedAt: string | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-[auto_1fr] md:items-center">
        <DifficultyRing s={s} />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-1 lg:grid-cols-2">
          <Stat label="Contest rating" value={s.contest ? `${s.contest.rating} (${s.contest.attended} contests)` : "No contests"} />
          <Stat label="Global ranking" value={s.ranking ? s.ranking.toLocaleString("en-IN") : "–"} />
          {s.streak !== undefined && <Stat label="Current streak" value={`${s.streak} day${s.streak === 1 ? "" : "s"}`} />}
          {s.activeDays !== undefined && <Stat label="Active days (year)" value={s.activeDays} />}
        </div>
      </div>
      {s.calendar && fetchedAt ? (
        <ActivityHeatmap calendar={s.calendar} end={fetchedAt} unit="submission" summary={{ activeDays: s.activeDays }} />
      ) : (
        <p className="text-xs text-muted-foreground">Refresh to load your submission heatmap.</p>
      )}
    </div>
  );
}

function GitHubView({ s, fetchedAt }: { s: GitHubStats; fetchedAt: string | null }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Public repos" value={s.repos} />
        <Stat label="Stars earned" value={s.stars} />
        <Stat label="Followers" value={s.followers} />
      </div>
      {s.languages.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Top languages: {s.languages.map((l) => `${l.name} (${l.repos})`).join(", ")}
        </p>
      )}
      {s.calendar && fetchedAt ? (
        <ActivityHeatmap calendar={s.calendar} end={fetchedAt} unit="contribution" summary={{ total: s.contributions }} />
      ) : null}
    </div>
  );
}
