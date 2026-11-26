import {
  CircleCheckIcon,
  CircleXIcon,
  ClipboardPenIcon,
  ListChecksIcon,
  SendIcon,
  ShieldQuestionIcon,
  TrophyIcon,
  UndoIcon,
  UsersIcon,
} from "lucide-react";
import { IconBadge } from "@/components/status-badge";
import type { Eligibility } from "@/modules/recruitment/eligibility";
import { APPLICATION_STATUS_LABELS } from "@/modules/recruitment/schemas";

/** Icon-only eligibility badge; the tooltip lists what is missing. */
export function EligibilityBadge({ eligibility }: { eligibility: Eligibility }) {
  if (!eligibility.verified) {
    return (
      <IconBadge label="Verify your academics to see eligibility" variant="outline" className="text-muted-foreground">
        <ShieldQuestionIcon />
      </IconBadge>
    );
  }
  if (eligibility.eligible) {
    return (
      <IconBadge label="You are eligible">
        <CircleCheckIcon />
      </IconBadge>
    );
  }
  return (
    <IconBadge label={`Not eligible: ${eligibility.reasons.join("; ")}`} variant="destructive">
      <CircleXIcon />
    </IconBadge>
  );
}

const STAGE_ICON = {
  applied: SendIcon,
  shortlisted: ListChecksIcon,
  assessment: ClipboardPenIcon,
  interview: UsersIcon,
  selected: TrophyIcon,
  rejected: CircleXIcon,
  withdrawn: UndoIcon,
} as const;

/** Icon-only application stage badge; the stage name is in the tooltip. */
export function ApplicationStatusBadge({ status }: { status: keyof typeof STAGE_ICON }) {
  const Icon = STAGE_ICON[status];
  const variant = status === "rejected" ? "destructive" : status === "withdrawn" ? "outline" : status === "selected" ? "default" : "secondary";
  return (
    <IconBadge label={`Application: ${APPLICATION_STATUS_LABELS[status]}`} variant={variant}>
      <Icon />
    </IconBadge>
  );
}
