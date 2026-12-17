"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/forms";

export function PublishAssessment({ action }: { action: () => Promise<FormState> }) {
  const [pending, run] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        run(async () => {
          const result = await action();
          if (result.status === "success") toast.success(result.message);
          else toast.error(result.message);
        })
      }
    >
      {pending ? "Publishing…" : "Publish scores to students"}
    </Button>
  );
}
