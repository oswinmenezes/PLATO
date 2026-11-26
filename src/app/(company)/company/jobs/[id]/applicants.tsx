"use client";

import { ExternalLinkIcon, UsersIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ApplicationStatusBadge } from "@/components/job-badges";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { APPLICATION_STATUS_LABELS, PIPELINE } from "@/modules/recruitment/schemas";
import type { Applicant } from "@/modules/recruitment/service";
import { resumeUrlAction, setStatusAction } from "../actions";

const NEXT_STAGES = (status: string) => {
  const i = PIPELINE.indexOf(status as (typeof PIPELINE)[number]);
  return [...PIPELINE.slice(i + 1), "rejected"] as string[];
};

export function Applicants({ applicants }: { applicants: Applicant[] }) {
  if (applicants.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon />
          </EmptyMedia>
          <EmptyTitle>No applicants yet</EmptyTitle>
          <EmptyDescription>Verified, eligible students who apply will appear here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {applicants.map((a) => (
        <ApplicantRow key={a.id} applicant={a} />
      ))}
    </ul>
  );
}

function ApplicantRow({ applicant: a }: { applicant: Applicant }) {
  const [next, setNext] = useState<string>("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [opening, startOpen] = useTransition();
  const closed = ["selected", "rejected", "withdrawn"].includes(a.status);

  function openResume() {
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    startOpen(async () => {
      const url = await resumeUrlAction(a.resumePath);
      if (url && tab) tab.location.href = url;
      else {
        tab?.close();
        toast.error("Could not open the resume.");
      }
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{a.academics.legal_name ?? a.name}</p>
          {a.headline && <p className="text-sm text-muted-foreground">{a.headline}</p>}
        </div>
        <StatusBadge
          status="approved"
          label={a.academics.verified_by_type === "registrar" ? "Academics verified by their college" : "Academics verified by Plato (documents)"}
        />
        <ApplicationStatusBadge status={a.status} />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Department</dt>
          <dd>{a.academics.department}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Graduates</dt>
          <dd>{String(a.academics.graduation_date).slice(0, 4)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">CGPA</dt>
          <dd className="tabular-nums">{Number(a.academics.cgpa).toFixed(2)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Backlogs</dt>
          <dd className="tabular-nums">{a.academics.backlogs}</dd>
        </div>
      </dl>
      {a.skills.length > 0 && <p className="text-sm text-muted-foreground">Skills: {a.skills.join(", ")}</p>}
      {a.coverNote && <p className="whitespace-pre-line rounded-md bg-muted/50 p-2 text-sm">{a.coverNote}</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button variant="outline" size="sm" onClick={openResume} disabled={opening}>
          {opening ? <Spinner /> : <ExternalLinkIcon />}
          Resume
        </Button>
        {!closed && (
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
            <Select value={next} onValueChange={setNext}>
              <SelectTrigger aria-label={`Move ${a.academics.legal_name} to`} className="w-full sm:w-44">
                <SelectValue placeholder="Move to…">{next ? APPLICATION_STATUS_LABELS[next] : undefined}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {NEXT_STAGES(a.status).map((s) => (
                  <SelectItem key={s} value={s}>
                    {APPLICATION_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              aria-label="Note to the student (optional)"
              placeholder="Note to the student (optional)"
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
              className="sm:w-64"
            />
            <Button
              size="sm"
              disabled={!next || pending}
              onClick={() =>
                start(async () => {
                  const r = await setStatusAction({ applicationId: a.id, status: next, note });
                  if (r.status === "success") {
                    toast.success(r.message);
                    setNext("");
                    setNote("");
                  } else toast.error(r.message);
                })
              }
            >
              {pending && <Spinner />}
              Update
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
