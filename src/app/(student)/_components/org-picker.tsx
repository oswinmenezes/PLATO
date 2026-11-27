"use client";

import { Building2Icon, CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DirectoryOrg } from "@/modules/student/service";

/** Searchable list of verified organizations (shadcn combobox pattern). */
export function OrgPicker({
  orgs,
  value,
  onChange,
  invalid,
}: {
  orgs: DirectoryOrg[];
  value: string | null;
  onChange: (id: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = orgs.find((o) => o.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id="org-picker"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className="w-full justify-between font-normal"
        >
          <span className={cn("flex min-w-0 items-center gap-2", !selected && "text-muted-foreground")}>
            <Building2Icon className="shrink-0" />
            <span className="truncate">{selected ? selected.name : "Search your organization"}</span>
          </span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Type a college name or city" />
          <CommandList>
            <CommandEmpty>No verified organization found. Ask your college to join PLATO.</CommandEmpty>
            <CommandGroup>
              {orgs.map((o) => (
                <CommandItem
                  key={o.id}
                  value={`${o.name} ${o.city ?? ""} ${o.state ?? ""}`}
                  onSelect={() => {
                    onChange(o.id);
                    setOpen(false);
                  }}
                >
                  <CheckIcon className={cn(value === o.id ? "opacity-100" : "opacity-0")} />
                  <span className="min-w-0">
                    <span className="block truncate">{o.name}</span>
                    {(o.city || o.state) && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {[o.city, o.state].filter(Boolean).join(", ")}
                      </span>
                    )}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
