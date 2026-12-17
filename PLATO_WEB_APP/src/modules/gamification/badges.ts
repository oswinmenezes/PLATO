/** Badge catalogue. Keys match private.badges() in the database. */
export const BADGES = [
  { key: "first_contest", name: "First contest", howTo: "Take part in your first event or contest." },
  { key: "contest_5", name: "Contest regular", howTo: "Take part in 5 events or contests." },
  { key: "podium", name: "Podium", howTo: "Finish in the top 3 of an event." },
  { key: "streak_7", name: "On fire", howTo: "Reach a 7-day streak." },
  { key: "streak_30", name: "Unstoppable", howTo: "Reach a 30-day streak." },
  { key: "level_5", name: "Rising star", howTo: "Reach level 5 (1,000 XP)." },
  { key: "level_10", name: "Plato elite", howTo: "Reach level 10 (4,500 XP)." },
] as const;
export type BadgeKey = (typeof BADGES)[number]["key"];
export type EarnedBadge = { badge: BadgeKey; earned_on: string };

export const NO_BADGES_LABEL = "No badges unlocked yet";

/** Human summary for badge counters; zero is never shown as "0/7". */
export function badgeCountLabel(earned: number): string {
  return earned === 0 ? NO_BADGES_LABEL : `${earned} of ${BADGES.length} earned`;
}

/** Shorter form for compact headers and cards. */
export function badgeShortLabel(earned: number): string {
  return earned === 0 ? NO_BADGES_LABEL : `${earned}/${BADGES.length}`;
}
