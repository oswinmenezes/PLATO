import { z } from "zod";
import { parseCsv } from "@/lib/csv";

/** Roster CSV columns (PLAN.md Phase 4). Header names are matched case-insensitively. */
export const ROSTER_COLUMNS = ["name", "email", "usn", "department", "graduation_date", "cgpa", "backlogs"] as const;
export const ROSTER_MAX_ROWS = 5000;

export const rosterRowSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  email: z.union([z.literal(""), z.email("Invalid email.").max(254)]),
  usn: z.string().trim().min(1, "USN is required.").max(40),
  department: z.string().trim().min(2, "Department is required.").max(120),
  graduation_date: z.iso.date("Use YYYY-MM-DD."),
  cgpa: z.coerce.number("CGPA must be a number.").min(0, "CGPA 0-10.").max(10, "CGPA 0-10."),
  backlogs: z.coerce.number("Backlogs must be a number.").int("Whole number.").min(0).max(100),
});
export type RosterRow = z.infer<typeof rosterRowSchema>;

export type ParsedRoster = {
  headerError: string | null;
  rows: { line: number; data: RosterRow | null; raw: Record<string, string>; errors: string[] }[];
};

/** Parse + validate a roster CSV for the preview. The database re-checks on import. */
export function parseRoster(text: string): ParsedRoster {
  const table = parseCsv(text);
  if (table.length === 0) return { headerError: "The file is empty.", rows: [] };
  const header = table[0].map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const missing = ROSTER_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) return { headerError: `Missing column(s): ${missing.join(", ")}.`, rows: [] };
  const body = table.slice(1);
  if (body.length > ROSTER_MAX_ROWS) return { headerError: `Up to ${ROSTER_MAX_ROWS} rows per file.`, rows: [] };

  const seen = new Map<string, number>();
  return {
    headerError: null,
    rows: body.map((cells, i) => {
      const raw = Object.fromEntries(ROSTER_COLUMNS.map((c) => [c, cells[header.indexOf(c)] ?? ""])) as Record<string, string>;
      const parsed = rosterRowSchema.safeParse({ ...raw, backlogs: raw.backlogs === "" ? "0" : raw.backlogs });
      const errors = parsed.success ? [] : parsed.error.issues.map((x) => `${String(x.path[0])}: ${x.message}`);
      const usnKey = raw.usn.trim().toUpperCase();
      if (usnKey && seen.has(usnKey)) errors.push(`usn: duplicate of line ${seen.get(usnKey)}`);
      else if (usnKey) seen.set(usnKey, i + 2);
      return { line: i + 2, data: errors.length ? null : parsed.data!, raw, errors };
    }),
  };
}
