"use client";

import { useActionState } from "react";
import { TextAreaField, TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSeparator, FieldSet } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState, type FormState } from "@/lib/forms";
import { EMPLOYMENT_TYPES, WORK_MODES } from "@/modules/recruitment/schemas";
import { ASSESSMENT_TYPES } from "@/modules/student/schemas";

export type JobFormDefaults = Partial<Record<
  | "title" | "description" | "employmentType" | "workMode" | "location" | "ctcMin" | "ctcMax"
  | "assessmentType" | "minCgpa" | "maxBacklogs" | "departments" | "graduationYears" | "applyDeadline",
  string
>>;

function SelectField({
  name,
  label,
  options,
  defaultValue,
  placeholder,
}: {
  name: string;
  label: string;
  options: readonly { value: string; label: string }[];
  defaultValue?: string;
  placeholder?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={`f-${name}`}>{label}</FieldLabel>
      <Select name={name} defaultValue={defaultValue || undefined}>
        <SelectTrigger id={`f-${name}`} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function JobForm({
  action,
  defaults,
  tzLabel,
  status,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: JobFormDefaults;
  tzLabel: string;
  status: "new" | "draft" | "open" | "closed";
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const err = state.fieldErrors ?? {};
  const v = (k: keyof JobFormDefaults) => state.values?.[k] ?? defaults[k] ?? "";

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {(state.message || Object.keys(err).length > 0) && (
          <Alert variant={state.status === "success" ? "default" : "destructive"}>
            <AlertDescription>{state.message ?? "Please fix the highlighted fields."}</AlertDescription>
          </Alert>
        )}
        <TextField name="title" label="Role title" defaultValue={v("title")} error={err.title} required />
        <TextAreaField name="description" label="Description" rows={6} defaultValue={v("description")} error={err.description} />
        <div className="grid gap-5 sm:grid-cols-3">
          <SelectField name="employmentType" label="Type" options={EMPLOYMENT_TYPES} defaultValue={v("employmentType") || "full_time"} />
          <SelectField name="workMode" label="Work mode" options={WORK_MODES} defaultValue={v("workMode") || "onsite"} />
          <TextField name="location" label="Location (optional)" placeholder="Bengaluru" defaultValue={v("location")} error={err.location} />
          <TextField name="ctcMin" label="CTC from (LPA, optional)" inputMode="decimal" defaultValue={v("ctcMin")} error={err.ctcMin} />
          <TextField name="ctcMax" label="CTC up to (LPA, optional)" inputMode="decimal" defaultValue={v("ctcMax")} error={err.ctcMax} />
          <SelectField name="assessmentType" label="Assessment (optional)" options={ASSESSMENT_TYPES} defaultValue={v("assessmentType")} placeholder="Not set" />
        </div>

        <FieldSeparator />
        <FieldSet>
          <FieldLegend variant="label">Eligibility (checked against verified academics)</FieldLegend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="minCgpa" label="Minimum CGPA (optional)" inputMode="decimal" placeholder="e.g. 7.5" defaultValue={v("minCgpa")} error={err.minCgpa} />
            <TextField name="maxBacklogs" label="Max active backlogs (optional)" inputMode="numeric" placeholder="e.g. 0" defaultValue={v("maxBacklogs")} error={err.maxBacklogs} />
            <TextField
              name="departments"
              label="Departments (optional)"
              placeholder="Computer Science, Information Science"
              defaultValue={v("departments")}
              error={err.departments}
              description="Comma-separated, matched exactly (case doesn't matter). Empty = any."
            />
            <TextField
              name="graduationYears"
              label="Graduation years (optional)"
              placeholder="2026, 2027"
              defaultValue={v("graduationYears")}
              error={err.graduationYears ?? err["graduationYears.0"]}
              description="Empty = any."
            />
          </div>
        </FieldSet>

        <TextField
          name="applyDeadline"
          label={`Apply by (${tzLabel})`}
          type="datetime-local"
          defaultValue={v("applyDeadline")}
          error={err.applyDeadline}
          fieldClassName="sm:max-w-xs"
          required
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {(status === "new" || status === "draft") && (
            <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
              {pending && <Spinner />}
              Save draft
            </Button>
          )}
          {status === "open" && (
            <Button type="submit" name="intent" value="close" variant="outline" disabled={pending}>
              Close applications
            </Button>
          )}
          <Button type="submit" name="intent" value="open" disabled={pending}>
            {pending && <Spinner />}
            {status === "open" ? "Save changes" : status === "closed" ? "Reopen" : "Publish job"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
