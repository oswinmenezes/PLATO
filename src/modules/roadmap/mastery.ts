/** Topic mastery (0..1) → plain-language level. Pure, shared by UI and planner. */
export const WEAK_BELOW = 0.6;
export const STRONG_FROM = 0.8;

export type MasteryLevel = "weak" | "learning" | "strong";

export function masteryLevel(score: number): MasteryLevel {
  if (score < WEAK_BELOW) return "weak";
  if (score < STRONG_FROM) return "learning";
  return "strong";
}

/** Passing a topic check needs at least two thirds correct (same rule as the DB). */
export function passes(score: number, total: number): boolean {
  return total > 0 && score * 3 >= total * 2;
}
