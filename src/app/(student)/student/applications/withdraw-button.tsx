"use client";

import { UndoIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { withdrawAction } from "../jobs/actions";

export function WithdrawButton({ applicationId }: { applicationId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        <UndoIcon />
        Withdraw
      </Button>
    );
  }
  return (
    <div className="flex gap-2">
      <Button
        variant="destructive"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await withdrawAction(applicationId);
            if (r.status === "success") toast.success(r.message);
            else toast.error(r.message);
          })
        }
      >
        {pending && <Spinner />}
        Yes, withdraw
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
        Keep
      </Button>
    </div>
  );
}
