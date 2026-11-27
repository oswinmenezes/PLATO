"use client";

import { StarIcon, TrophyIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { levelProgress } from "@/modules/gamification/levels";

/** Animated "+N XP" card: the level bar fills from the old total to the new one. */
function XpGainCard({ awarded, total }: { awarded: number; total: number }) {
  const before = levelProgress(total - awarded);
  const after = levelProgress(total);
  const levelUp = after.level > before.level;
  const [ratio, setRatio] = useState(levelUp ? 0 : before.ratio);
  const [shown, setShown] = useState(total - awarded);

  useEffect(() => {
    const t = setTimeout(() => setRatio(after.ratio), 60);
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      setShown(Math.round(total - awarded + awarded * p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [after.ratio, awarded, total]);

  return (
    <div role="status" className="flex w-80 flex-col gap-2 rounded-lg border bg-popover p-4 text-popover-foreground shadow-lg">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-lg font-semibold text-xp">
          <StarIcon className="size-5 fill-current" aria-hidden />+{awarded} XP
        </span>
        {levelUp && (
          <span className="flex items-center gap-1 text-sm font-medium text-xp">
            <TrophyIcon className="size-4" aria-hidden />
            Level up!
          </span>
        )}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>Level {after.level}</span>
        <span>
          {shown} / {after.to} XP
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={`Level ${after.level} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(after.ratio * 100)}
      >
        <div className="h-full rounded-full bg-xp transition-[width] duration-700 ease-out" style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

export function showXpGain(awarded: number, total: number) {
  if (!awarded || awarded <= 0) return;
  toast.custom(() => <XpGainCard awarded={awarded} total={total} />, { duration: 4500 });
}
