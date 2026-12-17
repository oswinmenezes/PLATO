import type { Academics } from "@/modules/student/service";

const dateFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Read-only academic record (the locked part of the profile). */
export function AcademicsSummary({ academics }: { academics: Academics }) {
  const rows: [string, string | null][] = [
    ["Name on record", academics.legal_name],
    ["USN", academics.usn],
    ["Department", academics.department],
    ["Graduation", dateFmt.format(new Date(`${academics.graduation_date}T00:00:00+05:30`))],
    ["CGPA", Number(academics.cgpa).toFixed(2)],
    ["Active backlogs", String(academics.backlogs)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
      {rows
        .filter(([, v]) => v)
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
