"use client";

import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { chooseRoleAction } from "../actions";
import { RoleChoice } from "../_components/role-choice";

export function ChooseRoleForm() {
  const [state, action, pending] = useActionState(chooseRoleAction, initialFormState);
  return (
    <form action={action}>
      <FieldGroup>
        {state.message && (
          <Alert variant="destructive">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
        <RoleChoice error={state.fieldErrors?.accountType} />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Spinner />}
          Continue
        </Button>
      </FieldGroup>
    </form>
  );
}
