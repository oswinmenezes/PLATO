"use client";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { CAREER_DOMAINS } from "@/modules/student/schemas";

/** Multi-select career domains as checkbox cards (shadcn field-choice-card pattern). */
export function DomainChoice({ defaultValue = [], error }: { defaultValue?: string[]; error?: string }) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Career domains</FieldLegend>
      <FieldDescription>Pick up to 5. This shapes your roadmap and practice.</FieldDescription>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {CAREER_DOMAINS.map((d) => (
          <FieldLabel key={d.value} htmlFor={`domain-${d.value}`}>
            <Field orientation="horizontal">
              <Checkbox
                id={`domain-${d.value}`}
                name="domains"
                value={d.value}
                defaultChecked={defaultValue.includes(d.value)}
              />
              <FieldContent>
                <FieldTitle>{d.label}</FieldTitle>
                <FieldDescription>{d.description}</FieldDescription>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </div>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  );
}
