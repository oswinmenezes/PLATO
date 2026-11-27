"use client";

import { BriefcaseIcon, Building2Icon, GraduationCapIcon } from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { SelfServiceAccountType } from "@/modules/identity/schemas";

const ROLES: {
  value: SelfServiceAccountType;
  title: string;
  description: string;
  icon: typeof GraduationCapIcon;
}[] = [
  {
    value: "student",
    title: "Student",
    description: "Prepare for placements and apply to jobs.",
    icon: GraduationCapIcon,
  },
  {
    value: "org_staff",
    title: "Organization",
    description: "College or university placement team.",
    icon: Building2Icon,
  },
  {
    value: "company_staff",
    title: "Company",
    description: "Hire students through PLATO.",
    icon: BriefcaseIcon,
  },
];

export function RoleChoice({
  defaultValue,
  error,
}: {
  defaultValue?: string;
  error?: string;
}) {
  const initial = ROLES.some((r) => r.value === defaultValue) ? defaultValue : undefined;
  return (
    <FieldSet>
      <FieldLegend variant="label">I am joining as</FieldLegend>
      <RadioGroup name="accountType" defaultValue={initial} required className="gap-2">
        {ROLES.map(({ value, title, description, icon: Icon }) => (
          <FieldLabel key={value} htmlFor={`role-${value}`}>
            <Field orientation="horizontal">
              <Icon className="size-5 shrink-0 text-primary" />
              <FieldContent>
                <FieldTitle>{title}</FieldTitle>
                <FieldDescription>{description}</FieldDescription>
              </FieldContent>
              <RadioGroupItem value={value} id={`role-${value}`} />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  );
}
