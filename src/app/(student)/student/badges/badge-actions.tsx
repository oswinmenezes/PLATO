"use client";

import { SendIcon, Undo2Icon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { applyBadgeAction, withdrawBadgeAction } from "./actions";

export function ApplyBadgeButton({ slug, name }: { slug: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await applyBadgeAction(slug);
          if (r.status === "error") toast.error(r.message);
          else toast.success(r.message);
        })
      }
      aria-label={`Apply for the ${name} badge test`}
    >
      {pending ? <Spinner /> : <SendIcon />}
      Apply for badge test
    </Button>
  );
}

export function WithdrawBadgeButton({ applicationId }: { applicationId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await withdrawBadgeAction(applicationId);
          if (r.status === "error") toast.error(r.message);
        })
      }
    >
      {pending ? <Spinner /> : <Undo2Icon />}
      Withdraw
    </Button>
  );
}
