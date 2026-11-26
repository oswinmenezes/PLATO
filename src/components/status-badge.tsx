import {
  BanIcon,
  CircleXIcon,
  ClockIcon,
  FlameIcon,
  ShieldCheckIcon,
  ShieldQuestionIcon,
  SparklesIcon,
  StarIcon,
} from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ApprovalStatus } from "@/modules/identity/types";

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
  approved: { label: "Verified", icon: <ShieldCheckIcon />, variant: "default" },
  pending: {
    label: "Pending verification",
    icon: <ClockIcon />,
    variant: "outline",
    className: "border-warning text-warning",
  },
  rejected: { label: "Rejected", icon: <CircleXIcon />, variant: "destructive" },
  suspended: { label: "Suspended", icon: <BanIcon />, variant: "destructive" },
};

export function StatusBadge({ status, label }: { status: ApprovalStatus; label?: string }) {
  const s = STATUS[status];
  return (
    <IconBadge label={label ?? s.label} variant={s.variant} className={s.className}>
      {s.icon}
    </IconBadge>
  );
}

/** Self-reported data nobody has checked yet. */
export function UnverifiedBadge({ label = "Not verified yet" }: { label?: string }) {
  return (
    <IconBadge label={label} variant="outline" className="text-muted-foreground">
      <ShieldQuestionIcon />
    </IconBadge>
  );
}

export function StreakBadge({ days }: { days: number }) {
  return (
    <IconBadge label={`${days}-day streak`} className="bg-xp text-xp-foreground tabular-nums">
      <FlameIcon />
      {days}
    </IconBadge>
  );
}

export function XpBadge({ xp }: { xp: number }) {
  return (
    <IconBadge label={`${xp} XP`} className="bg-xp text-xp-foreground tabular-nums">
      <StarIcon />
      {xp}
    </IconBadge>
  );
}

export function AiGeneratedBadge() {
  return (
    <IconBadge label="AI-generated" variant="outline">
      <SparklesIcon />
    </IconBadge>
  );
}
