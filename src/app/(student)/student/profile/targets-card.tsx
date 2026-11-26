"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useActionState, useTransition } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { initialFormState } from "@/lib/forms";
import { ASSESSMENT_TYPES, MAX_TARGETS } from "@/modules/student/schemas";
import type { StudentOverview } from "@/modules/student/service";
import { addTargetAction, removeTargetAction } from "../actions";
import { AssessmentSelect } from "../../_components/assessment-select";

const assessmentLabel = (v: string | null) => ASSESSMENT_TYPES.find((a) => a.value === v)?.label;
const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export function TargetsCard({ targets }: { targets: StudentOverview["targets"] }) {
  const [state, action, pending] = useActionState(addTargetAction, initialFormState);
  const [removing, startRemove] = useTransition();
  const err = state.fieldErrors ?? {};

  return (
    <div className="flex flex-col gap-4">
      {targets.length === 0 ? (
        <p className="text-sm text-muted-foreground">No target companies yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {targets.map((t) => (
            <li key={t.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{t.companyName}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {[t.role, assessmentLabel(t.assessmentType), t.targetDate && dateFmt.format(new Date(`${t.targetDate}T00:00:00+05:30`))]
                    .filter(Boolean)
                    .join(" · ") || "No details"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${t.companyName}`}
                disabled={removing}
                onClick={() => startRemove(() => removeTargetAction(t.id))}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {targets.length < MAX_TARGETS && (
        <form action={action} key={state.status === "success" ? state.message + String(targets.length) : "add"} noValidate>
          {state.message && state.status === "error" && (
            <Alert variant="destructive" className="mb-3">
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1.2fr_auto] sm:items-start">
            <TextField name="companyName" label="Company" placeholder="e.g. Infosys" defaultValue={state.values?.companyName} error={err.companyName} />
            <TextField name="role" label="Role (optional)" defaultValue={state.values?.role} error={err.role} />
            <Field>
              <FieldLabel htmlFor="new-target-type">Assessment (optional)</FieldLabel>
              <AssessmentSelect id="new-target-type" name="assessmentType" defaultValue={state.values?.assessmentType || undefined} />
            </Field>
            <Button type="submit" variant="outline" className="sm:mt-6" disabled={pending}>
              <PlusIcon />
              Add
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
