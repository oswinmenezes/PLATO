"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useActionState, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { MAX_TARGETS } from "@/modules/student/schemas";
import { completeOnboardingAction } from "../actions";
import { AssessmentSelect } from "../../_components/assessment-select";
import { DomainChoice } from "../../_components/domain-choice";

type Row = { key: number; companyName: string; role: string; assessmentType: string; targetDate: string };
const emptyRow = (key: number): Row => ({ key, companyName: "", role: "", assessmentType: "", targetDate: "" });

export function OnboardingForm({ defaultDomains }: { defaultDomains: string[] }) {
  const [state, action, pending] = useActionState(completeOnboardingAction, initialFormState);
  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  const err = state.fieldErrors ?? {};

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const filled = rows
    .filter((r) => r.companyName.trim())
    .map((r) => ({ companyName: r.companyName, role: r.role, assessmentType: r.assessmentType, targetDate: r.targetDate }));

  return (
    <form action={action}>
      <input type="hidden" name="targets" value={JSON.stringify(filled)} />
      <FieldGroup>
        {state.message && (
          <Alert variant="destructive">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}

        <DomainChoice
          // Remount with the submitted choices after a failed save (React resets forms on submit).
          key={state.values?.domains ?? "initial"}
          defaultValue={state.values?.domains !== undefined ? state.values.domains.split(",").filter(Boolean) : defaultDomains}
          error={err.domains}
        />

        <FieldSeparator />

        <FieldSet>
          <FieldLegend variant="label">Target companies</FieldLegend>
          <FieldDescription>
            Where do you want to get placed? Add as many as you like (up to {MAX_TARGETS}). Leave it
            empty if you are not sure yet.
          </FieldDescription>
          <ul className="flex flex-col gap-3">
            {rows.map((r, i) => (
              <li key={r.key} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1.4fr_1fr_1.2fr_auto_auto] sm:items-end">
                <div className="grid gap-1.5">
                  <FieldLabel htmlFor={`t-name-${r.key}`} className="text-xs text-muted-foreground">
                    Company
                  </FieldLabel>
                  <Input
                    id={`t-name-${r.key}`}
                    placeholder="e.g. TCS, Infosys, Deloitte"
                    value={r.companyName}
                    onChange={(e) => update(r.key, { companyName: e.target.value })}
                    maxLength={120}
                  />
                </div>
                <div className="grid gap-1.5">
                  <FieldLabel htmlFor={`t-role-${r.key}`} className="text-xs text-muted-foreground">
                    Role
                  </FieldLabel>
                  <Input
                    id={`t-role-${r.key}`}
                    placeholder="e.g. Systems Engineer"
                    value={r.role}
                    onChange={(e) => update(r.key, { role: e.target.value })}
                    maxLength={120}
                  />
                </div>
                <div className="grid gap-1.5">
                  <FieldLabel htmlFor={`t-type-${r.key}`} className="text-xs text-muted-foreground">
                    Assessment
                  </FieldLabel>
                  <AssessmentSelect
                    id={`t-type-${r.key}`}
                    value={r.assessmentType}
                    onValueChange={(v) => update(r.key, { assessmentType: v })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <FieldLabel htmlFor={`t-date-${r.key}`} className="text-xs text-muted-foreground">
                    Date (optional)
                  </FieldLabel>
                  <Input
                    id={`t-date-${r.key}`}
                    type="date"
                    value={r.targetDate}
                    onChange={(e) => update(r.key, { targetDate: e.target.value })}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove company ${i + 1}`}
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [emptyRow(r.key + 1)]))}
                >
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ul>
          {err.targets && <FieldError>{err.targets}</FieldError>}
          {Object.entries(err)
            .filter(([k]) => k.startsWith("targets."))
            .slice(0, 1)
            .map(([k, m]) => (
              <FieldError key={k}>{m}</FieldError>
            ))}
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-fit"
            disabled={rows.length >= MAX_TARGETS}
            onClick={() => setRows((rs) => [...rs, emptyRow(Math.max(...rs.map((x) => x.key)) + 1)])}
          >
            <PlusIcon />
            Add another company
          </Button>
        </FieldSet>

        <Button type="submit" className="w-full sm:w-fit sm:self-end" disabled={pending}>
          {pending && <Spinner />}
          Continue to dashboard
        </Button>
      </FieldGroup>
    </form>
  );
}
