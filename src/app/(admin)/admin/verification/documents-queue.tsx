"use client";

import { CheckIcon, ExternalLinkIcon, FileTextIcon, XIcon } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { TextAreaField } from "@/components/form-field";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { DOCUMENT_TYPES } from "@/modules/student/schemas";
import type { DocumentReviewItem } from "@/modules/student/service";
import { documentUrlAction, reviewDocumentAction } from "./actions";

const STATUS = { pending: "pending", approved: "approved", rejected: "rejected" } as const;
const docLabel = (v: string) => DOCUMENT_TYPES.find((d) => d.value === v)?.label ?? v;
const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const fmt = (iso: string) => dateFmt.format(new Date(iso));

export function DocumentsQueue({ items }: { items: DocumentReviewItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((i) => i.id === openId) ?? null;
  const sorted = [
    ...items.filter((i) => i.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    ...items.filter((i) => i.status !== "pending"),
  ];

  if (items.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileTextIcon />
          </EmptyMedia>
          <EmptyTitle>No documents yet</EmptyTitle>
          <EmptyDescription>Independent students&apos; verification documents will appear here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-2">
        {sorted.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setOpenId(item.id)}
              className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <StatusBadge status={STATUS[item.status]} label={item.status === "approved" ? "Approved" : undefined} />
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-medium">{item.academics?.legal_name ?? item.studentName ?? "Student"}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {docLabel(item.docType)} · {fmt(item.createdAt)}
                </span>
              </span>
              <span className="text-sm text-primary">{item.status === "pending" ? "Review" : "View"}</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        {open && <ReviewDocument key={open.id} item={open} onDone={() => setOpenId(null)} />}
      </Dialog>
    </>
  );
}

function ReviewDocument({ item, onDone }: { item: DocumentReviewItem; onDone: () => void }) {
  const [state, action, pending] = useActionState(reviewDocumentAction, initialFormState);
  const [opening, startOpening] = useTransition();
  const handled = useRef(state);

  useEffect(() => {
    if (state !== handled.current && state.status === "success") {
      handled.current = state;
      toast.success(state.message);
      onDone();
    }
  }, [state, onDone]);

  function openDocument() {
    // Open the tab synchronously (popup blockers), then point it at the signed URL.
    // ("noopener" would make window.open return null, so clear opener manually.)
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    startOpening(async () => {
      const url = await documentUrlAction(item.storagePath);
      if (url && tab) tab.location.href = url;
      else {
        tab?.close();
        toast.error("Could not open the document.");
      }
    });
  }

  const a = item.academics;
  return (
    <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <div className="flex items-center gap-2">
          <StatusBadge status={STATUS[item.status]} />
          <DialogTitle>{a?.legal_name ?? item.studentName ?? "Student"}</DialogTitle>
        </div>
        <DialogDescription>
          {docLabel(item.docType)} · submitted {fmt(item.createdAt)}
        </DialogDescription>
      </DialogHeader>

      {a ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Department</dt>
          <dd>{a.department}</dd>
          <dt className="text-muted-foreground">Graduation</dt>
          <dd>{a.graduation_date}</dd>
          <dt className="text-muted-foreground">CGPA</dt>
          <dd className="tabular-nums">{Number(a.cgpa).toFixed(2)}</dd>
          <dt className="text-muted-foreground">Active backlogs</dt>
          <dd className="tabular-nums">{a.backlogs}</dd>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">The student&apos;s record has changed since (for example, they joined a college).</p>
      )}

      <Button type="button" variant="outline" onClick={openDocument} disabled={opening}>
        {opening ? <Spinner /> : <ExternalLinkIcon />}
        Open document (link valid 5 minutes)
      </Button>

      {item.status === "pending" ? (
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={item.id} />
          <p className="text-sm text-muted-foreground">
            Approve only if the document matches every value above.
          </p>
          {state.status === "error" && state.message && (
            <Alert variant="destructive">
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          <TextAreaField
            name="reason"
            label="Reason (required to reject)"
            placeholder="e.g. 'The CGPA on the marksheet is 7.1, not 7.4.'"
            error={state.fieldErrors?.reason}
            rows={3}
          />
          <DialogFooter className="gap-2">
            <Button type="submit" name="decision" value="rejected" variant="destructive" disabled={pending}>
              {pending ? <Spinner /> : <XIcon />}
              Reject
            </Button>
            <Button type="submit" name="decision" value="approved" disabled={pending}>
              {pending ? <Spinner /> : <CheckIcon />}
              Approve and verify
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          {item.status === "approved" ? "Approved" : `Rejected: ${item.rejectionReason ?? ""}`}
          {item.reviewedAt && ` · ${fmt(item.reviewedAt)}`}
        </p>
      )}
    </DialogContent>
  );
}
