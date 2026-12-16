import {
  BanIcon,
  CircleHelpIcon,
  CircleXIcon,
  ClockIcon,
  FlameIcon,
  SparklesIcon,
  StarIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { forwardRef, type ReactNode, type SVGProps } from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { levelProgress } from "@/modules/gamification/levels";
import type { ApprovalStatus } from "@/modules/identity/types";

/**
 * Simple Instagram-style verified seal with the tick cut out of the middle.
 * Shaped like a Lucide icon so it can sit in any icon slot (navs, cards, badges).
 */
export const VerifiedTick = forwardRef<SVGSVGElement, SVGProps<SVGSVGElement>>(
  function VerifiedTick({ className, ...props }, ref) {
    return (
      <svg
        ref={ref}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={cn("size-5 text-primary", className)}
        {...props}
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zM10.54 16.2 6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z"
        />
      </svg>
    );
  },
) as LucideIcon;

const TONE = {
  default: "text-primary",
  outline: "text-muted-foreground",
  destructive: "text-destructive",
  secondary: "text-muted-foreground",
} as const;

/**
 * A plain icon with its label in a tooltip. No pill or box around it, so
 * status and achievement icons read as part of the content instead of chips.
 */
export function PlainIconBadge({
  label,
  className,
  variant = "default",
  children,
}: {
  label: string;
  className?: string;
  variant?: keyof typeof TONE;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={label}
          tabIndex={0}
          className={cn(
            "inline-flex size-6 cursor-default items-center justify-center rounded-full transition-transform duration-200 hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none [&>svg]:size-5",
            TONE[variant],
            className,
          )}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Icon-only badges (PLAN.md section 1): no visible text. The label lives in a
 * tooltip and aria-label so screen readers and hover still explain it.
 */
export function IconBadge({
  label,
  className,
  variant,
  children,
}: {
  label: string;
  className?: string;
  variant?: "default" | "outline" | "destructive" | "secondary";
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          role="img"
          aria-label={label}
          tabIndex={0}
          variant={variant}
          className={cn("cursor-default", className)}
        >
          {children}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

const STATUS: Record<
  ApprovalStatus,
  { label: string; icon: ReactNode; variant: "default" | "outline" | "destructive"; className?: string }
> = {
  approved: { label: "Verified", icon: <VerifiedTick className="animate-pop" />, variant: "default" },
  pending: {
    label: "Pending verification",
    icon: <ClockIcon />,
    variant: "outline",
    className: "text-warning",
  },
  rejected: { label: "Rejected", icon: <CircleXIcon />, variant: "destructive" },
  suspended: { label: "Suspended", icon: <BanIcon />, variant: "destructive" },
};

export function StatusBadge({ status, label }: { status: ApprovalStatus; label?: string }) {
  const s = STATUS[status];
  return (
    <PlainIconBadge label={label ?? s.label} variant={s.variant} className={s.className}>
      {s.icon}
    </PlainIconBadge>
  );
}

/** Self-reported data nobody has checked yet. */
export function UnverifiedBadge({ label = "Not verified yet" }: { label?: string }) {
  return (
    <PlainIconBadge label={label} variant="outline">
      <CircleHelpIcon />
    </PlainIconBadge>
  );
}

export function StreakBadge({ days }: { days: number }) {
  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm tabular-nums"
      aria-label={`${days} day streak`}
      title={`${days} day streak`}
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-background">
        <FlameIcon className="size-3.5" aria-hidden />
      </span>
      <span className="font-semibold">{days}</span>
      <span className="text-muted-foreground">{days === 1 ? "day streak" : "day streak"}</span>
    </div>
  );
}

export function XpBadge({ xp }: { xp: number }) {
  const { level, from, to, ratio } = levelProgress(xp);
  const inLevel = xp - from;
  const needed = to - from;
  return (
    <div
      className="inline-flex min-w-[170px] items-center gap-3 rounded-full border px-3 py-1.5"
      aria-label={`Level ${level}, ${xp} XP`}
      title={`Level ${level} · ${xp} XP (${inLevel}/${needed} to next level)`}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">
        {level}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2 text-xs leading-none">
          <span className="font-medium">Level {level}</span>
          <span className="text-muted-foreground tabular-nums">{xp} XP</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={inLevel} aria-valuemin={0} aria-valuemax={needed}>
          <div className="h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${Math.max(ratio * 100, xp > 0 ? 2 : 0)}%` }} />
        </div>
      </div>
    </div>
  );
}

export function AiGeneratedBadge() {
  return (
    <IconBadge label="AI-generated" variant="outline">
      <SparklesIcon />
    </IconBadge>
  );
}
