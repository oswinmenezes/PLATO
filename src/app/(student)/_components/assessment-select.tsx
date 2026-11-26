"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ASSESSMENT_TYPES } from "@/modules/student/schemas";

export function AssessmentSelect({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
}: {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
}) {
  return (
    <Select name={name} value={value} defaultValue={defaultValue} onValueChange={onValueChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Assessment (optional)" />
      </SelectTrigger>
      <SelectContent>
        {ASSESSMENT_TYPES.map((a) => (
          <SelectItem key={a.value} value={a.value}>
            {a.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
