"use client";

import { ProfileCardDialog } from "@/components/student-profile-dialog";

import {
  CopyIcon,
  GraduationCapIcon,
  HistoryIcon,
  KeyRoundIcon,
  MoreHorizontalIcon,
  PencilIcon,
  SearchIcon,
  ShieldOffIcon,
  UserXIcon,
  UsersIcon,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { IconBadge, StatusBadge } from "@/components/status-badge";
import { TextAreaField, TextField } from "@/components/form-field";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatDateTime } from "@/lib/time";
import type { HistoryEntry, RosterEntry } from "@/modules/org/service";
import { affiliationAction, editRecordAction, historyAction, newCodeAction, revokeCodeAction } from "../actions";

type View = "waiting" | "attention" | "verified" | "all";
const inView = (r: RosterEntry, v: View) =>
  v === "all" ||
  // Placement officers can't see codes ("hidden"): unjoined students count as waiting.
  (v === "waiting" && !r.linked && (r.codeState === "waiting" || r.codeState === "hidden")) ||
  (v === "attention" && !r.linked && r.codeState !== "waiting" && r.codeState !== "hidden") ||
  (v === "verified" && r.linked);

const CODE_LABEL: Record<string, string> = {
  waiting: "Code sent, waiting for the student",
  redeemed: "Joined",
  expired: "Code expired",
  revoked: "Code revoked",
  none: "No code yet",
  hidden: "",
};

function StateBadge({ r }: { r: RosterEntry }) {
  if (r.linked) {
    if (r.affiliation?.status === "graduated") {
      return (
        <IconBadge label="Graduated" variant="secondary">
          <GraduationCapIcon />
        </IconBadge>
      );
    }
    if (r.affiliation?.status === "ended") {
      return (
        <IconBadge label="Left the college" variant="outline">
          <UserXIcon />
        </IconBadge>
      );
    }
    return <StatusBadge status="approved" label="Joined and verified" />;
  }
  if (r.codeState === "waiting") return <StatusBadge status="pending" label={CODE_LABEL.waiting} />;
  if (r.codeState === "hidden") return <StatusBadge status="pending" label="Not joined yet" />;
  return (
    <IconBadge label={CODE_LABEL[r.codeState]} variant="destructive">
      <ShieldOffIcon />
    </IconBadge>
  );
}

export function RosterTable({ entries, isRegistrar, tz }: { entries: RosterEntry[]; isRegistrar: boolean; tz: string }) {
  const [profileId,setProfileId] = useState<string|null>(null);
  const [view, setView] = useState<View>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<RosterEntry | null>(null);
  const [history, setHistory] = useState<{ entry: RosterEntry; items: HistoryEntry[] | null } | null>(null);
  const [shownCode, setShownCode] = useState<{ entry: RosterEntry; code: string } | null>(null);
  const [ending, setEnding] = useState<RosterEntry | null>(null);
  const [pending, start] = useTransition();

  const counts = useMemo(
    () => ({
      waiting: entries.filter((e) => inView(e, "waiting")).length,
      attention: entries.filter((e) => inView(e, "attention")).length,
      verified: entries.filter((e) => inView(e, "verified")).length,
    }),
    [entries],
  );
  const visible = useMemo(() => {
    const query = q.trim().toLowerCase();
    return entries.filter(
      (e) => inView(e, view) && (!query || `${e.legalName} ${e.usn} ${e.email} ${e.department}`.toLowerCase().includes(query)),
    );
  }, [entries, view, q]);

  const act = (fn: () => Promise<{ status: string; message?: string; code?: string }>, entry?: RosterEntry) =>
    start(async () => {
      const r = await fn();
      if (r.status === "success") {
        toast.success(r.message);
        if (r.code && entry) setShownCode({ entry, code: r.code });
      } else toast.error(r.message ?? "Something went wrong.");
    });

  if (entries.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon />
          </EmptyMedia>
          <EmptyTitle>No students yet</EmptyTitle>
          <EmptyDescription>
            {isRegistrar ? "Import your student list from a CSV to send join codes." : "Your registrar hasn't imported students yet."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ProfileCardDialog userId={profileId} onClose={() => setProfileId(null)} />
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="all">All ({entries.length})</TabsTrigger>
            <TabsTrigger value="waiting">Waiting ({counts.waiting})</TabsTrigger>
            <TabsTrigger value="attention">Needs attention ({counts.attention})</TabsTrigger>
            <TabsTrigger value="verified">Joined ({counts.verified})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative lg:ml-auto lg:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search students" placeholder="Search name, USN, email" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table className="min-w-[44rem]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12"><span className="sr-only">Status</span></TableHead>
              <TableHead>Name</TableHead>
              <TableHead>USN</TableHead>
              <TableHead>Department</TableHead>
              <TableHead className="text-right">CGPA</TableHead>
              <TableHead className="text-right">Backlogs</TableHead>
              <TableHead>Graduates</TableHead>
              <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => (
              <TableRow key={r.id}>
                <TableCell><StateBadge r={r} /></TableCell>
                <TableCell>
                  {r.userId ? (
                    <button type="button" onClick={() => setProfileId(r.userId)} className="block text-left font-medium underline-offset-4 hover:underline" aria-label={`View profile of ${r.legalName}`}>
                      {r.legalName}
                    </button>
                  ) : <span className="block font-medium">{r.legalName}</span>}
                  <span className="block text-xs text-muted-foreground">{r.email ?? "No email"}</span>
                </TableCell>
                <TableCell className="font-mono text-xs">{r.usn}</TableCell>
                <TableCell>{r.department}</TableCell>
                <TableCell className="text-right tabular-nums">{r.cgpa.toFixed(2)}</TableCell>
                <TableCell className="text-right tabular-nums">{r.backlogs}</TableCell>
                <TableCell className="text-muted-foreground">{formatDate(`${r.graduationDate}T12:00:00Z`, tz)}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Actions for ${r.legalName}`} disabled={pending}>
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => { setHistory({ entry: r, items: null }); historyAction(r.id).then((items) => setHistory({ entry: r, items })); }}>
                        <HistoryIcon />
                        Change history
                      </DropdownMenuItem>
                      {isRegistrar && (
                        <>
                          <DropdownMenuItem onSelect={() => setEditing(r)}>
                            <PencilIcon />
                            Edit details
                          </DropdownMenuItem>
                          {!r.linked && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => act(() => newCodeAction(r.id), r)}>
                                <KeyRoundIcon />
                                Send a new code
                              </DropdownMenuItem>
                              {r.codeState === "waiting" && (
                                <DropdownMenuItem variant="destructive" onSelect={() => act(() => revokeCodeAction(r.id))}>
                                  <ShieldOffIcon />
                                  Revoke code
                                </DropdownMenuItem>
                              )}
                            </>
                          )}
                          {r.linked && r.affiliation?.status === "active" && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => act(() => affiliationAction(r.affiliation!.id, "graduated"))}>
                                <GraduationCapIcon />
                                Mark graduated
                              </DropdownMenuItem>
                              <DropdownMenuItem variant="destructive" onSelect={() => setEnding(r)}>
                                <UserXIcon />
                                Mark as left…
                              </DropdownMenuItem>
                            </>
                          )}
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {visible.length === 0 && <p className="text-center text-sm text-muted-foreground">No students match.</p>}

      {editing && <EditDialog entry={editing} onClose={() => setEditing(null)} />}
      {ending && <EndDialog entry={ending} onClose={() => setEnding(null)} />}

      <Dialog open={history !== null} onOpenChange={(o) => !o && setHistory(null)}>
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Change history</DialogTitle>
            <DialogDescription>{history?.entry.legalName} · {history?.entry.usn}</DialogDescription>
          </DialogHeader>
          {history?.items === null ? (
            <Spinner className="mx-auto" />
          ) : history?.items?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No changes recorded.</p>
          ) : (
            <ol className="flex flex-col gap-3 text-sm">
              {history?.items?.map((h, i) => (
                <li key={i} className="rounded-lg border p-3">
                  <p className="font-medium">{h.action.replaceAll("_", " ").replace(".", ": ")}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(h.at, tz)} · by {h.actorType.replace("_", " ")}
                  </p>
                  {h.reason && <p className="mt-1">Reason: {h.reason}</p>}
                  {h.before && h.after && <ChangeDiff before={h.before as Record<string, unknown>} after={h.after as Record<string, unknown>} />}
                </li>
              ))}
            </ol>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={shownCode !== null} onOpenChange={(o) => !o && setShownCode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New join code</DialogTitle>
            <DialogDescription>For {shownCode?.entry.legalName}. It is shown only once. The old code no longer works.</DialogDescription>
          </DialogHeader>
          <code className="rounded-lg bg-muted p-3 text-center font-mono text-lg tracking-wider">{shownCode?.code}</code>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(shownCode?.code ?? "");
                toast.success("Copied.");
              }}
            >
              <CopyIcon />
              Copy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ChangeDiff({ before, after }: { before: Record<string, unknown>; after: Record<string, unknown> }) {
  const keys = Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (keys.length === 0) return null;
  return (
    <ul className="mt-1 text-xs text-muted-foreground">
      {keys.map((k) => (
        <li key={k}>
          {k.replace("_", " ")}: {String(before[k] ?? "—")} → <span className="text-foreground">{String(after[k] ?? "—")}</span>
        </li>
      ))}
    </ul>
  );
}

function EditDialog({ entry, onClose }: { entry: RosterEntry; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit {entry.legalName}</DialogTitle>
          <DialogDescription>
            {entry.status === "verified"
              ? "This student is verified. Changes need a reason and are recorded in the history."
              : "Not joined yet."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = Object.fromEntries(new FormData(e.currentTarget));
            start(async () => {
              const r = await editRecordAction({ ...fd, id: entry.id });
              if (r.status === "success") {
                toast.success(r.message);
                onClose();
              } else setError(r.message ?? "Could not save.");
            });
          }}
        >
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="legalName" label="Name" defaultValue={entry.legalName} required />
            <TextField name="email" label="Email" type="email" defaultValue={entry.email ?? ""} />
            <TextField name="department" label="Department" defaultValue={entry.department} required />
            <TextField name="graduationDate" label="Graduation date" type="date" defaultValue={entry.graduationDate} required />
            <TextField name="cgpa" label="CGPA" inputMode="decimal" defaultValue={String(entry.cgpa)} required />
            <TextField name="backlogs" label="Active backlogs" inputMode="numeric" defaultValue={String(entry.backlogs)} required />
          </div>
          {entry.status === "verified" && (
            <TextAreaField name="reason" label="Reason for the change" placeholder="e.g. Revaluation result for semester 5" rows={2} required />
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EndDialog({ entry, onClose }: { entry: RosterEntry; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark {entry.legalName} as left?</DialogTitle>
          <DialogDescription>For students who left or transferred. Their verified academics and history are kept.</DialogDescription>
        </DialogHeader>
        <TextField name="endReason" label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Transferred to another college" />
        <DialogFooter>
          <Button
            variant="destructive"
            disabled={pending || reason.trim().length < 3}
            onClick={() =>
              start(async () => {
                const r = await affiliationAction(entry.affiliation!.id, "ended", reason);
                if (r.status === "success") {
                  toast.success(r.message);
                  onClose();
                } else toast.error(r.message);
              })
            }
          >
            {pending && <Spinner />}
            Mark as left
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
