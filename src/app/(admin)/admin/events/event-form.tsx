"use client";

import { useActionState, useState } from "react";
import { TextAreaField, TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState, type FormState } from "@/lib/forms";
import { EVENT_KINDS } from "@/modules/events/schemas";

export type EventFormDefaults = {
  title?: string;
  description?: string;
  kind?: string;
  mode?: string;
  location?: string;
  joinUrl?: string;
  startsAt?: string;
  endsAt?: string;
  registrationClosesAt?: string;
  capacity?: string;
};

export function EventForm({
  action,
  defaults,
  tzLabel,
  isDraft,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: EventFormDefaults;
  tzLabel: string;
  isDraft: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const err = state.fieldErrors ?? {};
  const v = (k: keyof EventFormDefaults) => state.values?.[k] ?? defaults[k] ?? "";
  const [mode, setMode] = useState(v("mode") || "online");

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.message && (
          <Alert variant={state.status === "success" ? "default" : "destructive"}>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
        {state.status === "error" && !state.message && Object.keys(err).length > 0 && (
          <Alert variant="destructive">
            <AlertDescription>Please fix the highlighted fields.</AlertDescription>
          </Alert>
        )}
        <TextField name="title" label="Title" defaultValue={v("title")} error={err.title} required />
        <TextAreaField
          name="description"
          label="Description"
          rows={5}
          defaultValue={v("description")}
          error={err.description}
          description="What it is, who it is for, and what to prepare."
        />

        <FieldSet>
          <FieldLegend variant="label">Type</FieldLegend>
          <RadioGroup name="kind" defaultValue={v("kind") || "other"} className="grid gap-2 sm:grid-cols-3">
            {EVENT_KINDS.map((k) => (
              <FieldLabel key={k.value} htmlFor={`kind-${k.value}`}>
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>{k.label}</FieldTitle>
                    <FieldDescription>{k.description}</FieldDescription>
                  </FieldContent>
                  <RadioGroupItem value={k.value} id={`kind-${k.value}`} />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend variant="label">When ({tzLabel})</FieldLegend>
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField name="startsAt" label="Starts" type="datetime-local" defaultValue={v("startsAt")} error={err.startsAt} required />
            <TextField name="endsAt" label="Ends" type="datetime-local" defaultValue={v("endsAt")} error={err.endsAt} required />
            <TextField
              name="registrationClosesAt"
              label="Registration closes"
              type="datetime-local"
              defaultValue={v("registrationClosesAt")}
              error={err.registrationClosesAt}
              required
            />
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Where</FieldLegend>
          <RadioGroup name="mode" value={mode} onValueChange={setMode} className="flex gap-6">
            {["online", "offline"].map((m) => (
              <Field key={m} orientation="horizontal" className="w-fit">
                <RadioGroupItem value={m} id={`mode-${m}`} />
                <FieldLabel htmlFor={`mode-${m}`} className="font-normal capitalize">
                  {m}
                </FieldLabel>
              </Field>
            ))}
          </RadioGroup>
          <div className="grid gap-5 sm:grid-cols-2">
            {mode === "offline" && (
              <TextField name="location" label="Venue" defaultValue={v("location")} error={err.location} required />
            )}
            <TextField
              name="joinUrl"
              label="Join link (optional)"
              type="url"
              placeholder="https://"
              defaultValue={v("joinUrl")}
              error={err.joinUrl}
              description="For other events only. MCQ contests run in the Test App."
            />
            <TextField
              name="capacity"
              label="Capacity (optional)"
              inputMode="numeric"
              defaultValue={v("capacity")}
              error={err.capacity}
              description="Leave empty for unlimited."
            />
          </div>
        </FieldSet>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {isDraft && (
            <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
              {pending && <Spinner />}
              Save draft
            </Button>
          )}
          <Button type="submit" name="intent" value="publish" disabled={pending}>
            {pending && <Spinner />}
            {isDraft ? "Publish" : "Save changes"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
