"use client";

import { CheckIcon, FileTextIcon, InboxIcon, XIcon } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { initialFormState } from "@/lib/forms";
import type { ApprovalStatus } from "@/modules/identity/types";
import { decideRequestAction } from "./actions";

export type QueueItem = {
  id: string;
  name: string;
  status: ApprovalStatus;
  submittedAt: string;
  updatedAt: string;
  rejectionReason: string | null;
  details: [label: string, value: string | null | undefined][];
};

type Kind = "org" | "company";

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const fmt = (iso: string) => dateFmt.format(new Date(iso));

/** Pending first (oldest first, so nobody waits forever), then the rest by latest change. */
function sortQueue(items: QueueItem[]) {
  const pending = items.filter((i) => i.status === "pending").sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  const rest = items.filter((i) => i.status !== "pending").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return [...pending, ...rest];
}

export function VerificationQueue({
  orgs,
  companies,
  initialTab,
}: {
  orgs: QueueItem[];
  companies: QueueItem[];
  initialTab: "orgs" | "companies" | "students";
}) {
  const pendingOrgs = orgs.filter((o) => o.status === "pending").length;
  const pendingCompanies = companies.filter((c) => c.status === "pending").length;

  return (
    <Tabs defaultValue={initialTab} className="gap-4">
      <TabsList className="w-full sm:w-fit">
        <TabsTrigger value="orgs">
          Colleges{pendingOrgs > 0 && <span className="tabular-nums">({pendingOrgs})</span>}
        </TabsTrigger>
        <TabsTrigger value="companies">
          Companies{pendingCompanies > 0 && <span className="tabular-nums">({pendingCompanies})</span>}
        </TabsTrigger>
        <TabsTrigger value="students">Student documents</TabsTrigger>
      </TabsList>
      <TabsContent value="orgs">
        <QueueList kind="org" items={sortQueue(orgs)} />
      </TabsContent>
      <TabsContent value="companies">
        <QueueList kind="company" items={sortQueue(companies)} />
      </TabsContent>
      <TabsContent value="students">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileTextIcon />
            </EmptyMedia>
            <EmptyTitle>No documents yet</EmptyTitle>
            <EmptyDescription>
              Independent students upload verification documents from their profile. Their
              requests will appear here once document upload is live.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </TabsContent>
    </Tabs>
  );
}

function QueueList({ kind, items }: { kind: Kind; items: QueueItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((i) => i.id === openId) ?? null;

  if (items.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <InboxIcon />
          </EmptyMedia>
          <EmptyTitle>No requests yet</EmptyTitle>
          <EmptyDescription>
            New {kind === "org" ? "college" : "company"} requests will show up here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      {/* Wide screens: table */}
      <div className="hidden rounded-xl border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <span className="sr-only">Status</span>
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Contact email</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <StatusBadge status={item.status} />
                </TableCell>
                <TableCell className="font-medium">{item.name}</TableCell>
                <TableCell className="text-muted-foreground">{item.details[0]?.[1]}</TableCell>
                <TableCell className="text-muted-foreground">{fmt(item.submittedAt)}</TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant={item.status === "pending" ? "default" : "outline"}
                    onClick={() => setOpenId(item.id)}
                  >
                    {item.status === "pending" ? "Review" : "View"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Phones and small tablets: stacked cards */}
      <ul className="flex flex-col gap-2 md:hidden">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setOpenId(item.id)}
              className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <StatusBadge status={item.status} />
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-medium">{item.name}</span>
                <span className="truncate text-xs text-muted-foreground">{fmt(item.submittedAt)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        {open && <ReviewDialog key={open.id} kind={kind} item={open} onDone={() => setOpenId(null)} />}
      </Dialog>
    </>
  );
}

function ReviewDialog({ kind, item, onDone }: { kind: Kind; item: QueueItem; onDone: () => void }) {
  const [state, action, pending] = useActionState(decideRequestAction.bind(null, kind), initialFormState);
  const canDecide = item.status === "pending";
  const handled = useRef(state);

  useEffect(() => {
    if (state !== handled.current && state.status === "success") {
      handled.current = state;
      toast.success(state.message);
      onDone();
    }
  }, [state, onDone]);

  return (
    <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <div className="flex items-center gap-2">
          <StatusBadge status={item.status} />
          <DialogTitle>{item.name}</DialogTitle>
        </div>
        <DialogDescription>Submitted {fmt(item.submittedAt)}</DialogDescription>
      </DialogHeader>

      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        {item.details
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
      </dl>

      {item.rejectionReason && item.status !== "approved" && (
        <Alert variant="destructive">
          <AlertDescription>Last reason: {item.rejectionReason}</AlertDescription>
        </Alert>
      )}

      {canDecide ? (
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={item.id} />
          {state.message && state.status === "error" && (
            <Alert variant="destructive">
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          <TextAreaField
            name="reason"
            label="Reason (required to reject)"
            placeholder="Tell them what to fix, e.g. 'Please use an official college email address.'"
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
              Approve
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          Decided {fmt(item.updatedAt)}. {item.status === "rejected" && "They can edit and resubmit, which puts it back in the queue."}
        </p>
      )}
    </DialogContent>
  );
}
