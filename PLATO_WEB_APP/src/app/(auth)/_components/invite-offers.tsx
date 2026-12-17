"use client";

import { Building2Icon, CheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MyInvite } from "@/modules/org/service";
import { acceptMyInviteAction } from "../request/actions";

const ROLE = { registrar: "Registrar", placement_officer: "Placement officer" } as const;

/** "You're invited to join X" — accept without needing the invite link. */
export function InviteOffers({ invites }: { invites: MyInvite[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, start] = useTransition();

  return (
    <div className="flex flex-col gap-3">
      {invites.map((i) => (
        <div key={i.id} className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center">
          <Building2Icon className="size-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">You&apos;re invited to join {i.organizationName}</p>
            <p className="text-sm text-muted-foreground">as {ROLE[i.role]}</p>
          </div>
          <Button
            disabled={pendingId !== null}
            onClick={() => {
              setPendingId(i.id);
              setError(null);
              start(async () => {
                const r = await acceptMyInviteAction(i.id);
                if (r.ok) router.replace("/org");
                else {
                  setError(r.message);
                  setPendingId(null);
                }
              });
            }}
          >
            {pendingId === i.id ? <Spinner /> : <CheckIcon />}
            Accept and join
          </Button>
        </div>
      ))}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
