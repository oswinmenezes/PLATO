"use client";

import { useActionState } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import type { StudentOverview } from "@/modules/student/service";
import { updateDetailsAction } from "../actions";
import { DomainChoice } from "../../_components/domain-choice";

export function DetailsForm({ overview }: { overview: StudentOverview }) {
  const [state, action, pending] = useActionState(updateDetailsAction, initialFormState);
  const err = state.fieldErrors ?? {};
  const d = overview.details;
  const v = (k: string, fallback: string | null | undefined) => state.values?.[k] ?? fallback ?? "";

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
            name="displayName"
            label="Display name"
            defaultValue={v("displayName", overview.displayName)}
            error={err.displayName}
            description="Shown on leaderboards (unless you hide yourself)."
            required
          />
          <TextField
            name="headline"
            label="Headline (optional)"
            placeholder="e.g. Final-year CSE, loves backend"
            defaultValue={v("headline", d.headline)}
            error={err.headline}
          />
          <TextField
            name="phone"
            label="Phone (optional)"
            type="tel"
            autoComplete="tel"
            defaultValue={v("phone", d.phone)}
            error={err.phone}
          />
          <TextField
            name="contactEmail"
            label="Contact email (optional)"
            type="email"
            defaultValue={v("contactEmail", d.contactEmail)}
            error={err.contactEmail}
            description="Shared with a company only if you consent."
          />
          <TextField
            name="skills"
            label="Skills"
            placeholder="Java, SQL, React, Excel"
            defaultValue={v("skills", d.skills.join(", "))}
            error={err.skills}
            description="Separate with commas."
            fieldClassName="sm:col-span-2"
          />
          <TextField name="github" label="GitHub (optional)" type="url" placeholder="https://github.com/…" defaultValue={v("github", d.links.github)} error={err.github} />
          <TextField name="linkedin" label="LinkedIn (optional)" type="url" placeholder="https://linkedin.com/in/…" defaultValue={v("linkedin", d.links.linkedin)} error={err.linkedin} />
          <TextField name="portfolio" label="Portfolio (optional)" type="url" placeholder="https://" defaultValue={v("portfolio", d.links.portfolio)} error={err.portfolio} />
        </div>
        <FieldSeparator />
        <DomainChoice
          // Remount with the submitted choices after a failed save (React resets forms on submit).
          key={state.values?.domains ?? "initial"}
          defaultValue={state.values?.domains !== undefined ? state.values.domains.split(",").filter(Boolean) : d.domains}
          error={err.domains}
        />
        <Button type="submit" className="w-full sm:w-fit sm:self-end" disabled={pending}>
          {pending && <Spinner />}
          Save profile
        </Button>
      </FieldGroup>
    </form>
  );
}
