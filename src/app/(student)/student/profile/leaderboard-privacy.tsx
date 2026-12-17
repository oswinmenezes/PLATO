"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { leaderboardVisibilityAction, recruitmentVisibilityAction } from "../leaderboard/actions";

export function LeaderboardPrivacy({
  initial,
  recruitment = false,
}: {
  initial: boolean;
  recruitment?: boolean;
}) {
  const id = recruitment ? "recruitment" : "show-on-boards";
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={id}>
          {recruitment ? "Make me discoverable to recruiters" : "Show me on leaderboards and Discover"}
        </FieldLabel>
        <FieldDescription>
          {recruitment ? (
            "Approved companies can view and shortlist you by name, college, roadmap, public rank, verified coding stats, activity calendars, public GitHub projects, streaks, XP, badges, follower and following counts, topic scores and mock results. Turning this off removes you from discovery and saved lists."
          ) : (
            <>
              Students, approved institutions and PLATO admins can see your name, XP, ranks, streaks,
              badges, follower and following counts, verified coding stats, activity calendars and public
              GitHub projects. Turn this off to hide from these directories. Recruiter visibility is
              separate.
            </>
          )}
        </FieldDescription>
      </FieldContent>
      <Switch
        id={id}
        checked={on}
        disabled={pending}
        onCheckedChange={(v) =>
          start(async () => {
            const ok = await (recruitment ? recruitmentVisibilityAction : leaderboardVisibilityAction)(
              v,
            );
            if (ok) {
              setOn(v);
              toast.success(
                recruitment
                  ? "Recruitment visibility updated."
                  : v
                    ? "You are visible on leaderboards."
                    : "You are hidden from leaderboards.",
              );
            } else toast.error("Could not save. Please try again.");
          })
        }
      />
    </Field>
  );
}
