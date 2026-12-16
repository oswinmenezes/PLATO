import { CrownIcon, FlagIcon, FlameIcon, MedalIcon, StarIcon, TrophyIcon, ZapIcon } from "lucide-react";
import { cn } from "cn";
import { PlainIconBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/time";
import { BADGES, badgeCountLabel, NO_BADGES_LABEL, type BadgeKey, type EarnedBadge } from "@/modules/gamification/badges";

const ICON: Record<BadgeKey, typeof FlagIcon> = {
  first_contest: FlagIcon,
  contest_5: MedalIcon,
  podium: TrophyIcon,
  streak_7: FlameIcon,
  streak_30: ZapIcon,
  level_5: StarIcon,
  level_10: CrownIcon,
};

/** Icon-only achievement badge; name and date (or how to earn it) in the tooltip. */
export function AchievementBadge({
  badge,
  earnedOn,
  locked = false,
  tz,
}: {
  badge: BadgeKey;
  earnedOn?: string;
  locked?: boolean;
  tz?: string;
}) {
  const meta = BADGES.find((b) => b.key === badge)!;
  const Icon = ICON[badge];
  const label = locked
    ? `${meta.name} (locked): ${meta.howTo}`
    : `${meta.name}${earnedOn ? `, earned ${formatDate(`${earnedOn}T12:00:00Z`, tz)}` : ""}`;
  return (
    <PlainIconBadge
      label={label}
      variant={locked ? "outline" : "default"}
      className={cn(
        "size-7 [&>svg]:size-6",
        locked ? "text-muted-foreground/45" : "text-xp drop-shadow-sm",
      )}
    >
      <Icon />
    </PlainIconBadge>
  );
}

/** Earned badges only (what other students see). */
export function EarnedBadges({ badges, tz }: { badges: EarnedBadge[]; tz?: string }) {
  if (badges.length === 0) {
    return <p className="text-sm text-muted-foreground">{NO_BADGES_LABEL}</p>;
  }
  return (
    <div className="flex flex-wrap justify-center gap-3" aria-label="Badges">
      {badges.map((b) => (
        <AchievementBadge key={b.badge} badge={b.badge} earnedOn={b.earned_on} tz={tz} />
      ))}
    </div>
  );
}

/** Earned badges first, then locked ones; nothing at all when none are earned. */
export function BadgeCollection({
  badges,
  tz,
  className,
}: {
  badges: EarnedBadge[];
  tz?: string;
  className?: string;
}) {
  const earned = new Map(badges.map((b) => [b.badge, b.earned_on]));
  if (earned.size === 0) return null;
  const ordered = [...BADGES].sort((a, b) => Number(earned.has(b.key)) - Number(earned.has(a.key)));
  return (
    <div
      className={cn("flex flex-wrap items-center gap-3", className)}
      aria-label={`Badges: ${badgeCountLabel(earned.size)}`}
    >
      {ordered.map((b) => (
        <AchievementBadge key={b.key} badge={b.key} earnedOn={earned.get(b.key)} locked={!earned.has(b.key)} tz={tz} />
      ))}
    </div>
  );
}
