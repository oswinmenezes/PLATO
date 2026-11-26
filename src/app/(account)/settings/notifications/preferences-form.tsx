"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { setPreferenceAction } from "../../notifications/actions";

type Row = { category: string; label: string; description: string; inApp: boolean; email: boolean };

export function PreferencesForm({ rows: initial, emailAvailable }: { rows: Row[]; emailAvailable: boolean }) {
  const [rows, setRows] = useState(initial);
  const [, start] = useTransition();

  function update(category: string, patch: Partial<Pick<Row, "inApp" | "email">>) {
    const prev = rows;
    const next = rows.map((r) => (r.category === category ? { ...r, ...patch } : r));
    setRows(next);
    const row = next.find((r) => r.category === category)!;
    start(async () => {
      const ok = await setPreferenceAction({ category, inApp: row.inApp, email: row.email });
      if (!ok) {
        setRows(prev);
        toast.error("Could not save. Please try again.");
      }
    });
  }

  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table className="min-w-[28rem]">
        <TableHeader>
          <TableRow>
            <TableHead>Category</TableHead>
            <TableHead className="w-24 text-center">In app</TableHead>
            <TableHead className="w-24 text-center">Email</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.category}>
              <TableCell className="whitespace-normal">
                <span className="block font-medium">{r.label}</span>
                <span className="block text-sm text-muted-foreground">{r.description}</span>
              </TableCell>
              <TableCell className="text-center">
                <Switch aria-label={`${r.label} in app`} checked={r.inApp} onCheckedChange={(v) => update(r.category, { inApp: v })} />
              </TableCell>
              <TableCell className="text-center">
                <Switch
                  aria-label={`${r.label} by email`}
                  checked={r.email}
                  onCheckedChange={(v) => update(r.category, { email: v })}
                  disabled={!emailAvailable && !r.email}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
