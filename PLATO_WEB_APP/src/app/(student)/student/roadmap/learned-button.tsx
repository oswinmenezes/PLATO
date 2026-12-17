"use client";

import { CircleCheckIcon, CircleIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VerifiedTick } from "@/components/status-badge";
import { Spinner } from "@/components/ui/spinner";
import type { Progress } from "@/modules/roadmap/service";
import { setLearnedAction } from "./actions";

/** "Mark as learned" (self-marked, no XP). A passed check stays done. */
export function LearnedButton({ lessonId, progress, onDone }: { lessonId: string; progress: Progress; onDone?: () => void }) {
  const [pending, start] = useTransition();
  if (progress === "check") {
    return (
      <Button variant="secondary" disabled>
        <VerifiedTick />
        Check passed
      </Button>
    );
  }
  const done = progress === "self";
  return (
    <Button
      variant={done ? "secondary" : "default"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setLearnedAction(lessonId, !done);
          if (r.status === "error") toast.error(r.message);
          else onDone?.();
        })
      }
    >
      {pending ? <Spinner /> : done ? <CircleCheckIcon /> : <CircleIcon />}
      {done ? "Learned (undo)" : "Mark as learned"}
    </Button>
  );
}
