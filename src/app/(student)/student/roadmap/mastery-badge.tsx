import { CircleAlertIcon, GaugeIcon } from "lucide-react";
import { PlainIconBadge, VerifiedTick } from "@/components/status-badge";
import type { MasteryLevel } from "@/modules/roadmap/mastery";

export function MasteryBadge({ level }: { level: MasteryLevel }) {
  const map = {
    weak: { label: "Mastery: weak, revise this topic", icon: CircleAlertIcon, className: "text-destructive", variant: "outline" as const },
    learning: { label: "Mastery: learning", icon: GaugeIcon, className: "", variant: "outline" as const },
    strong: { label: "Mastery: strong", icon: VerifiedTick, className: "", variant: "default" as const },
  }[level];
  const Icon = map.icon;
  return (
    <PlainIconBadge label={map.label} variant={map.variant} className={map.className}>
      <Icon />
    </PlainIconBadge>
  );
}
