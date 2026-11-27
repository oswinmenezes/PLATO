"use client";

import { CircleCheckIcon, CircleXIcon, DownloadIcon, FileUpIcon, TriangleAlertIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { TextAreaField } from "@/components/form-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { csvCell } from "@/lib/csv";
import { parseRoster, ROSTER_COLUMNS, type ParsedRoster } from "@/modules/org/roster";
import { rosterTemplate } from "@/modules/org/template";
import { ChevronDownIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { importRosterAction, type ImportOutcome } from "../../actions";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportRoster({ emailEnabled, sampleEmails }: { emailEnabled: boolean; sampleEmails: string[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedRoster | null>(null);
  const [reason, setReason] = useState("");
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [pending, start] = useTransition();

  async function pick(file: File | undefined) {
    setOutcome(null);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setParsed({ headerError: "The file is larger than 2 MB.", rows: [] });
      return;
    }
    setFileName(file.name);
    setParsed(parseRoster(await file.text()));
  }

  const valid = parsed?.rows.filter((r) => r.data) ?? [];
  const invalid = parsed?.rows.filter((r) => !r.data) ?? [];

  function runImport() {
    start(async () => {
      setOutcome(await importRosterAction(valid.map((r) => r.data!), reason));
    });
  }

  if (outcome?.ok) {
    const by = (k: string) => outcome.results.filter((r) => r.result === k);
    return (
      <div className="flex flex-col gap-4">
        <Alert>
          <CircleCheckIcon />
          <AlertTitle>Import finished</AlertTitle>
          <AlertDescription>
            {by("created").length} added · {by("updated").length} updated · {by("unchanged").length} unchanged · {by("error").length} not saved
            {outcome.emailed > 0 && ` · ${outcome.emailed} join codes emailed`}
          </AlertDescription>
        </Alert>
        {outcome.codes.length > 0 && (
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertTitle>Download the join codes now</AlertTitle>
            <AlertDescription className="flex flex-col gap-2">
              <span>
                {emailEnabled
                  ? `${outcome.codes.length} students have no email address. `
                  : "Email isn't set up yet, so codes were not sent. "}
                Codes are shown only once. Share each code privately with its student; anyone with a code can claim that record.
              </span>
              <Button
                variant="outline"
                className="w-fit"
                onClick={() =>
                  download(
                    "plato-join-codes.csv",
                    ["usn,name,email,join_code", ...outcome.codes.map((c) => [c.usn, c.name, c.email ?? "", c.code].map(csvCell).join(","))].join("\n"),
                  )
                }
              >
                <DownloadIcon />
                Download {outcome.codes.length} codes (CSV)
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {by("error").length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Rows not saved</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-1 text-sm">
                {by("error").map((r) => (
                  <li key={r.row}>
                    <span className="font-mono">{r.usn || `Row ${r.row}`}</span>: {r.error}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/org/students">Go to students</Link>
          </Button>
          <Button variant="outline" onClick={() => { setOutcome(null); setParsed(null); setFileName(null); }}>
            Import another file
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>1. Prepare the CSV</CardTitle>
          <CardDescription>
            Columns: <code className="text-xs">{ROSTER_COLUMNS.join(", ")}</code>. Dates as YYYY-MM-DD, CGPA out of
            10. Re-uploading updates students by USN; it never duplicates them or resets a used code.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <DownloadIcon />
                Download template
                <ChevronDownIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Sample students</DropdownMenuLabel>
              {[1, 5, 10].map((n) => (
                <DropdownMenuItem key={n} onSelect={() => download(`plato-roster-sample-${n}.csv`, rosterTemplate(n, sampleEmails))}>
                  {n} student{n === 1 ? "" : "s"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Upload and check</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Choose a CSV file" onChange={(e) => pick(e.target.files?.[0])} />
          <Button variant="outline" className="w-fit" onClick={() => input.current?.click()}>
            <FileUpIcon />
            {fileName ? `Change file (${fileName})` : "Choose CSV file"}
          </Button>

          {parsed?.headerError && (
            <Alert variant="destructive">
              <CircleXIcon />
              <AlertDescription>{parsed.headerError}</AlertDescription>
            </Alert>
          )}
          {parsed && !parsed.headerError && (
            <>
              <p className="text-sm">
                <span className="font-medium text-primary">{valid.length} ready</span>
                {invalid.length > 0 && <span className="text-destructive"> · {invalid.length} with problems (they will be skipped)</span>}
              </p>
              {invalid.length > 0 && (
                <div className="overflow-x-auto rounded-lg border">
                  <Table className="min-w-[32rem]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Line</TableHead>
                        <TableHead>USN</TableHead>
                        <TableHead>Problem</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invalid.slice(0, 100).map((r) => (
                        <TableRow key={r.line}>
                          <TableCell className="tabular-nums">{r.line}</TableCell>
                          <TableCell className="font-mono text-xs">{r.raw.usn || "—"}</TableCell>
                          <TableCell className="whitespace-normal text-destructive">{r.errors.join(" ")}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {valid.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>3. Import</CardTitle>
            <CardDescription>
              New students get a join code{emailEnabled ? " by email" : ""}. Changes to students who have already joined need a reason.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <TextAreaField
              name="reason"
              label="Reason for changes to verified students (optional)"
              placeholder="e.g. Semester 6 results"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            {outcome && !outcome.ok && (
              <Alert variant="destructive">
                <AlertDescription>{outcome.message}</AlertDescription>
              </Alert>
            )}
            <Button className="w-fit" onClick={runImport} disabled={pending}>
              {pending ? <Spinner /> : <UploadIcon />}
              Import {valid.length} student{valid.length === 1 ? "" : "s"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
