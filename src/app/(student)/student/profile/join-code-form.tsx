"use client";

import { KeyRoundIcon } from "lucide-react";
import { useActionState } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { redeemCodeAction } from "../actions";

export function JoinCodeForm({ compact = false }: { compact?: boolean }) {
  const [state, action, pending] = useActionState(redeemCodeAction, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.message && (
        <Alert variant={state.status === "success" ? "default" : "destructive"}>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex-1">
          <TextField
            name="code"
            label={compact ? "Join code" : "Join code from your college"}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase"
            error={state.fieldErrors?.code}
            description="Your college's placement cell emails it to you. It works once."
          />
        </div>
        <Button type="submit" className="sm:mt-6" disabled={pending}>
          {pending ? <Spinner /> : <KeyRoundIcon />}
          Link my college
        </Button>
      </div>
    </form>
  );
}
