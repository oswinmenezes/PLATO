"use client";

import type { ComponentProps, ReactNode } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Common = {
  name: string;
  label: string;
  error?: string;
  description?: ReactNode;
  /** Extra content on the label row (e.g. a "Forgot password?" link). */
  labelAside?: ReactNode;
  /** Classes for the Field wrapper (grid placement etc.); className styles the input. */
  fieldClassName?: string;
};

/** shadcn Field + Input with inline error wiring (aria-invalid, aria-describedby). */
export function TextField({
  name,
  label,
  error,
  description,
  labelAside,
  fieldClassName,
  ...input
}: Common & Omit<ComponentProps<typeof Input>, "name">) {
  const id = input.id ?? `f-${name}`;
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={error ? true : undefined} className={fieldClassName}>
      <div className="flex items-center">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {labelAside && <div className="ml-auto">{labelAside}</div>}
      </div>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...input}
      />
      {description && !error && <FieldDescription>{description}</FieldDescription>}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}

export function TextAreaField({
  name,
  label,
  error,
  description,
  fieldClassName,
  ...input
}: Common & Omit<ComponentProps<typeof Textarea>, "name">) {
  const id = input.id ?? `f-${name}`;
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={error ? true : undefined} className={fieldClassName}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...input}
      />
      {description && !error && <FieldDescription>{description}</FieldDescription>}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}
