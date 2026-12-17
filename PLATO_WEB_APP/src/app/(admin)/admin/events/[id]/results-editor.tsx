"use client";

import { MegaphoneIcon, SaveIcon, UsersIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Participant } from "@/modules/events/service";
import { publishResultsAction, saveResultsAction } from "../actions";

type Row = { studentId: string; name: string; rank: string; score: string; remarks: string };

/** Manual results upload (until the Test App records them automatically). */
export function ResultsEditor({
  eventId,
  participants,
  ended,
  published,
}: {
  eventId: string;
  participants: Participant[];
  ended: boolean;
  published: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    participants.map((p) => ({
      studentId: p.studentId,
      name: p.name ?? "Student",
      rank: p.result?.rank?.toString() ?? "",
      score: p.result?.score?.toString() ?? "",
      remarks: p.result?.remarks ?? "",
    })),
  );
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();
  const set = (id: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.studentId === id ? { ...r, ...patch } : r)));

  if (participants.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon />
          </EmptyMedia>
          <EmptyTitle>No participants yet</EmptyTitle>
          <EmptyDescription>Registered students will be listed here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const save = () =>
    startSave(async () => {
      const r = await saveResultsAction(
        eventId,
        rows.map(({ studentId, rank, score, remarks }) => ({ studentId, rank, score, remarks })),
      );
      if (r.status === "success") toast.success(r.message);
      else toast.error(r.message);
    });
  const publish = () =>
    startPublish(async () => {
      // Save what is on screen first so nothing unsaved is skipped.
      const saved = await saveResultsAction(
        eventId,
        rows.map(({ studentId, rank, score, remarks }) => ({ studentId, rank, score, remarks })),
      );
      if (saved.status !== "success") return void toast.error(saved.message);
      const r = await publishResultsAction(eventId);
      if (r.status === "success") toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-xl border">
        <Table className="min-w-[36rem]">
          <TableHeader>
            <TableRow>
              <TableHead>Participant</TableHead>
              <TableHead className="w-24">Rank</TableHead>
              <TableHead className="w-28">Score</TableHead>
              <TableHead>Remarks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.studentId}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell>
                  <Input aria-label={`Rank for ${r.name}`} inputMode="numeric" value={r.rank} disabled={!ended} onChange={(e) => set(r.studentId, { rank: e.target.value })} />
                </TableCell>
                <TableCell>
                  <Input aria-label={`Score for ${r.name}`} inputMode="decimal" value={r.score} disabled={!ended} onChange={(e) => set(r.studentId, { score: e.target.value })} />
                </TableCell>
                <TableCell>
                  <Input aria-label={`Remarks for ${r.name}`} value={r.remarks} maxLength={500} disabled={!ended} onChange={(e) => set(r.studentId, { remarks: e.target.value })} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!ended ? (
        <p className="text-sm text-muted-foreground">You can enter results after the event ends.</p>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={save} disabled={saving}>
            {saving ? <Spinner /> : <SaveIcon />}
            Save results
          </Button>
          {!published && (
            <Button onClick={publish} disabled={publishing}>
              {publishing ? <Spinner /> : <MegaphoneIcon />}
              Publish to participants
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
