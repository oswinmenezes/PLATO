import { CrownIcon, FlagIcon, FlameIcon, MedalIcon, StarIcon, TrophyIcon, ZapIcon } from "lucide-react";
import { cn } from "cn";
import { IconBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/time";
import { BADGES, type BadgeKey, type EarnedBadge } from "@/modules/gamification/badges";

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
    <IconBadge
      label={label}
      variant={locked ? "outline" : undefined}
      className={cn("h-7 px-2 [&>svg]:size-4!", locked ? "text-muted-foreground opacity-60" : "bg-xp text-xp-foreground")}
    >
      <Icon />
    </IconBadge>
  );
}

/** Earned badges only (what other students see). */
export function EarnedBadges({ badges, tz }: { badges: EarnedBadge[]; tz?: string }) {
  if (badges.length === 0) return null;
  return (
    <div className="flex flex-wrap justify-center gap-1.5" aria-label="Badges">
      {badges.map((b) => (
        <AchievementBadge key={b.badge} badge={b.badge} earnedOn={b.earned_on} tz={tz} />
      ))}
    </div>
  );
}

/** The full set for the student themselves: earned first, then locked. */
export function BadgeCollection({ badges, tz }: { badges: EarnedBadge[]; tz?: string }) {
  const earned = new Map(badges.map((b) => [b.badge, b.earned_on]));
  const ordered = [...BADGES].sort((a, b) => Number(earned.has(b.key)) - Number(earned.has(a.key)));
  return (
    <div className="flex flex-wrap gap-1.5" aria-label={`Badges: ${earned.size} of ${BADGES.length} earned`}>
      {ordered.map((b) => (
        <AchievementBadge key={b.key} badge={b.key} earnedOn={earned.get(b.key)} locked={!earned.has(b.key)} tz={tz} />
      ))}
    </div>
  );
}
