/** Mirrors public.xp_level(): level n needs 50 * n * (n - 1) XP (0, 100, 300, 600, 1000...). */
export function levelForXp(xp: number): number {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * Math.max(xp, 0)) / 100)) / 2));
}

export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

/** Progress inside the current level, 0..1. */
export function levelProgress(xp: number): { level: number; from: number; to: number; ratio: number } {
  const level = levelForXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, from, to, ratio: Math.min(1, Math.max(0, (xp - from) / (to - from))) };
}
