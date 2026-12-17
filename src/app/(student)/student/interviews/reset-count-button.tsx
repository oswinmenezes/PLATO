"use client";

import { RotateCcwIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { resetVoiceInterviewLimitAction } from "./actions";

export function ResetCountButton() {
  const [pending, startTransition] = useTransition();

  function reset() {
    startTransition(async () => {
      const success = await resetVoiceInterviewLimitAction().catch(() => false);
      if (success) toast.success("Count reset. You have 5 interviews available.");
      else toast.error("Couldn’t reset your interview count. Please try again.");
    });
  }

  return (
    <Button type="button" variant="outline" disabled={pending} onClick={reset}>
      {pending ? <Spinner /> : <RotateCcwIcon />}
      {pending ? "Resetting…" : "Reset count"}
    </Button>
  );
}
