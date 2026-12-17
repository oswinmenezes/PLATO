import { CalendarDaysIcon, CircleCheckIcon, MicIcon, TrophyIcon } from "lucide-react";
import { IconBadge } from "@/components/status-badge";
import type { EventKind } from "@/modules/events/schemas";

const KIND = {
  mcq_contest: { label: "MCQ contest (Plato Test App)", icon: TrophyIcon },
  mock_session: { label: "Mock interview session", icon: MicIcon },
  other: { label: "Event", icon: CalendarDaysIcon },
} as const;

/** Icon-only event kind badge; the label is in the tooltip. */
export function EventKindBadge({ kind }: { kind: EventKind }) {
  const { label, icon: Icon } = KIND[kind];
  return (
    <IconBadge label={label} variant="secondary">
      <Icon />
    </IconBadge>
  );
}

export function RegisteredBadge() {
  return (
    <IconBadge label="You are registered">
      <CircleCheckIcon />
    </IconBadge>
  );
}
