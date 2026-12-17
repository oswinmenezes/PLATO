"use client";

import { BriefcaseBusiness, GraduationCap, Landmark } from "lucide-react";
import { useState } from "react";
import { FieldError } from "@/components/ui/field";
import type { SelfServiceAccountType } from "@/modules/identity/schemas";

const roles = [
  {
    value: "student",
    title: "Student",
    description: "Use a personal or college email. You can link your college later.",
    icon: GraduationCap,
  },
  {
    value: "org_staff",
    title: "Institution",
    description:
      "For placement cells and college staff. Use your invited email or register your institution for verification after signup.",
    icon: Landmark,
  },
  {
    value: "company_staff",
    title: "Company",
    description: "For recruiters. Submit your company details for verification after signup.",
    icon: BriefcaseBusiness,
  },
] satisfies {
  value: SelfServiceAccountType;
  title: string;
  description: string;
  icon: typeof GraduationCap;
}[];

export function RoleChoice({ defaultValue, error }: { defaultValue?: string; error?: string }) {
  const [selected, setSelected] = useState(roles.find((role) => role.value === defaultValue)?.value);
  const active = roles.find((role) => role.value === selected);
  return (
    <fieldset className="min-w-0" aria-describedby="role-help">
      <legend className="mb-2 text-sm font-medium">Account type</legend>
      <div className="grid grid-cols-3 gap-2">
        {roles.map(({ value, title, icon: Icon }) => (
          <label key={value} className="relative cursor-pointer">
            <input
              className="peer sr-only"
              type="radio"
              name="accountType"
              value={value}
              required
              checked={selected === value}
              onChange={() => setSelected(value)}
            />
            <span className="flex flex-col items-center gap-2 rounded-xl border px-1 py-3 text-xs font-medium transition-colors hover:bg-muted peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background sm:text-sm">
              <Icon className="size-5" aria-hidden="true" />
              {title}
            </span>
          </label>
        ))}
      </div>
      <p id="role-help" aria-live="polite" className="mt-2 text-sm leading-5 text-muted-foreground">
        {active?.description ?? "Choose Institution if you work in a college placement cell."}
      </p>
      {error && !selected && <FieldError>{error}</FieldError>}
    </fieldset>
  );
}
