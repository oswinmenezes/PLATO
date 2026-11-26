"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { leaderboardVisibilityAction } from "../leaderboard/actions";

export function LeaderboardPrivacy({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor="show-on-boards">Show me on leaderboards</FieldLabel>
        <FieldDescription>
          Others see only your display name, level, XP and streaks. Turn off to hide from boards and
          profile cards; you will still see your own rank.
        </FieldDescription>
      </FieldContent>
      <Switch
        id="show-on-boards"
        checked={on}
        disabled={pending}
        onCheckedChange={(v) =>
          start(async () => {
            const ok = await leaderboardVisibilityAction(v);
            if (ok) {
              setOn(v);
              toast.success(v ? "You are visible on leaderboards." : "You are hidden from leaderboards.");
            } else toast.error("Could not save. Please try again.");
          })
        }
      />
    </Field>
  );
}
