"use client";

import { useActionState } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState, type FormState } from "@/lib/forms";
import { INDIAN_STATES } from "@/lib/india";
import { submitCompanyRequestAction, submitOrgRequestAction } from "./actions";

export type RequestDefaults = Record<string, string | undefined>;

type Props = { kind: "org" | "company"; defaults: RequestDefaults; isEdit: boolean };

export function RequestForm({ kind, defaults, isEdit }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    kind === "org" ? submitOrgRequestAction : submitCompanyRequestAction,
    initialFormState,
  );
  const err = state.fieldErrors ?? {};
  const v = (key: string) => state.values?.[key] ?? defaults[key] ?? "";
  const noun = kind === "org" ? "organization" : "company";

  return (
    <form action={action} noValidate>
      <FieldGroup>
        {(state.message || Object.keys(err).length > 0) && (
          <Alert variant="destructive">
            <AlertDescription>{state.message ?? "Please fix the highlighted fields."}</AlertDescription>
          </Alert>
        )}

        <FieldSet>
          <FieldLegend>{kind === "org" ? "Organization details" : "Company details"}</FieldLegend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              name="name"
              label={kind === "org" ? "Organization name" : "Company name"}
              defaultValue={v("name")}
              error={err.name}
              fieldClassName="sm:col-span-2"
              required
            />
            <TextField
              name="officialEmail"
              label="Official email"
              type="email"
              defaultValue={v("officialEmail")}
              error={err.officialEmail}
              description={`An address at the ${noun}'s own domain helps us verify faster.`}
              required
            />
            <TextField
              name="website"
              label="Website (optional)"
              type="url"
              placeholder="https://"
              defaultValue={v("website")}
              error={err.website}
            />
            {kind === "org" ? (
              <>
                <TextField
                  name="university"
                  label="Affiliated university (optional)"
                  defaultValue={v("university")}
                  error={err.university}
                />
                <TextField
                  name="aisheCode"
                  label="AISHE code (optional)"
                  placeholder="C-12345"
                  defaultValue={v("aisheCode")}
                  error={err.aisheCode}
                />
              </>
            ) : (
              <>
                <TextField
                  name="emailDomain"
                  label="Company email domain (optional)"
                  placeholder="company.com"
                  defaultValue={v("emailDomain")}
                  error={err.emailDomain}
                />
                <TextField name="cin" label="CIN (optional)" defaultValue={v("cin")} error={err.cin} />
                <TextField name="gstin" label="GSTIN (optional)" defaultValue={v("gstin")} error={err.gstin} />
              </>
            )}
          </div>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend>Location</FieldLegend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              name="location.city"
              label="City"
              defaultValue={v("location.city")}
              error={err["location.city"]}
              required
            />
            <Field data-invalid={err["location.state"] ? true : undefined}>
              <FieldLabel htmlFor="f-location.state">State</FieldLabel>
              <Select name="location.state" defaultValue={v("location.state") || undefined} required>
                <SelectTrigger
                  id="f-location.state"
                  className="w-full"
                  aria-invalid={err["location.state"] ? true : undefined}
                >
                  <SelectValue placeholder="Choose a state" />
                </SelectTrigger>
                <SelectContent>
                  {INDIAN_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {err["location.state"] && <FieldError>{err["location.state"]}</FieldError>}
            </Field>
          </div>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend>Contact person</FieldLegend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              name="contact.name"
              label="Full name"
              autoComplete="name"
              defaultValue={v("contact.name")}
              error={err["contact.name"]}
              required
            />
            <TextField
              name="contact.designation"
              label="Designation"
              placeholder={kind === "org" ? "Training & Placement Officer" : "HR Manager"}
              defaultValue={v("contact.designation")}
              error={err["contact.designation"]}
              required
            />
            <TextField
              name="contact.phone"
              label="Phone"
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              defaultValue={v("contact.phone")}
              error={err["contact.phone"]}
              required
            />
          </div>
        </FieldSet>

        <Button type="submit" className="w-full sm:w-auto sm:self-end" disabled={pending}>
          {pending && <Spinner />}
          {isEdit ? "Save and resubmit" : "Submit for verification"}
        </Button>
      </FieldGroup>
    </form>
  );
}
