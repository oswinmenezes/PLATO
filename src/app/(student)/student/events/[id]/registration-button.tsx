"use client";

import { CalendarCheckIcon, CalendarXIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cancelRegistrationAction, registerAction } from "../actions";

export function RegistrationButton({
  eventId,
  registered,
  canRegister,
  canCancel,
  full,
}: {
  eventId: string;
  registered: boolean;
  canRegister: boolean;
  canCancel: boolean;
  full: boolean;
}) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const run = (fn: (id: string) => Promise<{ status: string; message?: string }>) =>
    start(async () => {
      const r = await fn(eventId);
      if (r.status === "success") toast.success(r.message);
      else toast.error(r.message ?? "Something went wrong.");
      setConfirming(false);
    });

  if (registered) {
    if (!canCancel) return null;
    return confirming ? (
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="destructive" disabled={pending} onClick={() => run(cancelRegistrationAction)}>
          {pending ? <Spinner /> : <CalendarXIcon />}
          Yes, cancel my registration
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
          Keep it
        </Button>
      </div>
    ) : (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        <CalendarXIcon />
        Cancel registration
      </Button>
    );
  }

  return (
    <Button disabled={!canRegister || full || pending} onClick={() => run(registerAction)}>
      {pending ? <Spinner /> : <CalendarCheckIcon />}
      {full ? "Event is full" : canRegister ? "Register" : "Registration closed"}
    </Button>
  );
}
