import { ArrowUpRightIcon, Code2Icon, CodeXmlIcon, GitCommitHorizontalIcon } from "lucide-react";
import Link from "next/link";
import { ActivityHeatmap } from "@/components/heatmap";
import { PlainIconBadge, VerifiedTick } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import type { CodingProfile, GitHubStats, LeetCodeStats, Platform } from "@/modules/student/coding-profiles";

const SITES: Record<Platform, { name: string; url: (handle: string) => string }> = {
  leetcode: { name: "LeetCode", url: (h) => `https://leetcode.com/u/${h}/` },
  github: { name: "GitHub", url: (h) => `https://github.com/${h}` },
};

/** Read-only coding snapshot for the dashboard. Full details live on the profile page. */
export function CodingSnapshot({ profiles }: { profiles: CodingProfile[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["leetcode", "github"] as const).map((platform) => (
        <PlatformTile
          key={platform}
          platform={platform}
          profile={profiles.find((p) => p.platform === platform) ?? null}
        />
      ))}
    </div>
  );
}

function PlatformTile({ platform, profile }: { platform: Platform; profile: CodingProfile | null }) {
  const site = SITES[platform];
  const Icon = platform === "leetcode" ? CodeXmlIcon : GitCommitHorizontalIcon;
  const ready = profile?.stats;

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-medium">
          <Icon className="size-5 text-primary" />
          {site.name}
          {profile?.testMode ? <span className="text-xs text-muted-foreground">Test account</span> : profile?.verifiedAt && (
            <PlainIconBadge label={`${site.name} account verified`}>
              <VerifiedTick />
            </PlainIconBadge>
          )}
        </h3>
        {profile && (
          <a
            href={site.url(profile.handle)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 truncate text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            <span className="truncate">{profile.handle}</span>
            <ArrowUpRightIcon className="size-3.5 shrink-0" />
          </a>
        )}
      </div>

      {!ready ? (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {profile?.testMode ? "Refresh this test account from your profile." : profile
              ? "Verify this account to show your activity here."
              : `Link your ${site.name} account to track practice on your dashboard.`}
          </p>
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href="/student/profile">
              {profile?.testMode ? "Manage account" : profile ? "Finish verification" : "Link account"}
              <ArrowUpRightIcon />
            </Link>
          </Button>
        </div>
      ) : platform === "leetcode" ? (
        <LeetCodeSnapshot stats={profile.stats as LeetCodeStats} fetchedAt={profile.fetchedAt} />
      ) : (
        <GitHubSnapshot stats={profile.stats as GitHubStats} fetchedAt={profile.fetchedAt} />
      )}
    </section>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md bg-muted/50 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-base font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Heatmap({ calendar, fetchedAt, unit }: { calendar: Record<string, number>; fetchedAt: string | null; unit: string }) {
  const days = Object.keys(calendar).length;
  if (!days) return <p className="text-xs text-muted-foreground">Refresh your profile to load the activity heatmap.</p>;
  return (
    <ActivityHeatmap
      calendar={calendar}
      end={fetchedAt ?? Object.keys(calendar).sort().at(-1)!}
      unit={unit}
      summary={{ activeDays: days }}
    />
  );
}

function LeetCodeSnapshot({ stats: s, fetchedAt }: { stats: LeetCodeStats; fetchedAt: string | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <MiniStat label="Solved" value={s.solved.all} />
        <MiniStat label="Streak" value={`${s.streak ?? 0}d`} />
        <MiniStat label="Rating" value={s.contest?.rating ?? "–"} />
      </div>
      {s.calendar && <Heatmap calendar={s.calendar} fetchedAt={fetchedAt} unit="submission" />}
    </div>
  );
}

function GitHubSnapshot({ stats: s, fetchedAt }: { stats: GitHubStats; fetchedAt: string | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <MiniStat label="Contributions" value={s.contributions ?? 0} />
        <MiniStat label="Stars" value={s.stars} />
        <MiniStat label="Repos" value={s.repos} />
      </div>
      {s.calendar && <Heatmap calendar={s.calendar} fetchedAt={fetchedAt} unit="contribution" />}
      {s.languages.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Code2Icon className="size-3.5" />
          {s.languages.slice(0, 4).map((l) => l.name).join(" · ")}
        </p>
      )}
    </div>
  );
}
