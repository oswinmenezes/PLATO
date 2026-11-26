"use client";

import { useActionState } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import type { Academics } from "@/modules/student/service";
import { saveAcademicsAction } from "../actions";

/** Independent students: self-reported academics (locked once submitted for review). */
export function AcademicsForm({ academics }: { academics: Academics | null }) {
  const [state, action, pending] = useActionState(saveAcademicsAction, initialFormState);
  const err = state.fieldErrors ?? {};
  const v = (k: string, fallback: string | number | null | undefined) => state.values?.[k] ?? String(fallback ?? "");

  return (
    <form action={action} noValidate>
      <FieldGroup>
        {state.message && (
          <Alert variant={state.status === "success" ? "default" : "destructive"}>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="legalName"
            label="Name as on your marksheet"
            defaultValue={v("legalName", academics?.legal_name)}
            error={err.legalName}
            required
          />
          <TextField
            name="department"
            label="Branch / department"
            placeholder="e.g. Computer Science"
            defaultValue={v("department", academics?.department)}
            error={err.department}
            required
          />
          <TextField
            name="graduationDate"
            label="Expected graduation"
            type="date"
            defaultValue={v("graduationDate", academics?.graduation_date)}
            error={err.graduationDate}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              name="cgpa"
              label="CGPA (out of 10)"
              inputMode="decimal"
              defaultValue={v("cgpa", academics?.cgpa)}
              error={err.cgpa}
              required
            />
            <TextField
              name="backlogs"
              label="Active backlogs"
              inputMode="numeric"
              defaultValue={v("backlogs", academics?.backlogs ?? 0)}
              error={err.backlogs}
              required
            />
          </div>
        </div>
        <Button type="submit" variant="outline" className="w-full sm:w-fit" disabled={pending}>
          {pending && <Spinner />}
          Save academic details
        </Button>
      </FieldGroup>
    </form>
  );
}
