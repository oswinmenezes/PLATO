import {
  CircleCheckIcon,
  CircleHelpIcon,
  CircleXIcon,
  ClipboardPenIcon,
  ListChecksIcon,
  SendIcon,
  TrophyIcon,
  UndoIcon,
  UsersIcon,
} from "lucide-react";
import { PlainIconBadge } from "@/components/status-badge";
import type { Eligibility } from "@/modules/recruitment/eligibility";
import { APPLICATION_STATUS_LABELS } from "@/modules/recruitment/schemas";

/** Icon-only eligibility badge; the tooltip lists what is missing. */
export function EligibilityBadge({ eligibility }: { eligibility: Eligibility }) {
  if (!eligibility.verified) {
    return (
      <PlainIconBadge label="Verify your academics to see eligibility" variant="outline">
        <CircleHelpIcon />
      </PlainIconBadge>
    );
  }
  if (eligibility.eligible) {
    return (
      <PlainIconBadge label="You are eligible">
        <CircleCheckIcon />
      </PlainIconBadge>
    );
  }
  return (
    <PlainIconBadge label={`Not eligible: ${eligibility.reasons.join("; ")}`} variant="destructive">
      <CircleXIcon />
    </PlainIconBadge>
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
    <PlainIconBadge label={`Application: ${APPLICATION_STATUS_LABELS[status]}`} variant={variant}>
      <Icon />
    </PlainIconBadge>
  );
}
