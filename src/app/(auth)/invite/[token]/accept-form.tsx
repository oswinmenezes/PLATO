"use client";

import { CheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { acceptInviteAction } from "./actions";

export function AcceptForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await acceptInviteAction(token);
            if (r.ok) router.replace("/org");
            else setError(r.message);
          })
        }
      >
        {pending ? <Spinner /> : <CheckIcon />}
        Accept invite
      </Button>
    </div>
  );
}
