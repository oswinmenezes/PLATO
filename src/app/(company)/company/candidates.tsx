import { createContext, useContext, useState, useTransition } from "react";
import { Bookmark, Check, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableRow, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fmt, roles, skills, stages, type Candidate } from "./talent";
import { ProfileCardDialog } from "@/components/student-profile-dialog";
import { saveTalent } from "./talent-actions";

export const PreviewSave = createContext<((id: string, saved: boolean) => void) | null>(null);

function Save({ s }: { s: Candidate }) {
  const previewSave = useContext(PreviewSave);
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant={s.saved ? "secondary" : "outline"}
      aria-pressed={s.saved}
      aria-label={(s.saved ? "Remove from shortlist " : "Shortlist ") + s.name}
      disabled={pending}
      onClick={() =>
        start(async () => {
          if (previewSave) {
            previewSave(s.id, !s.saved);
            toast.success(s.saved ? "Removed from sample shortlist." : "Added to sample shortlist.");
          } else if (await saveTalent(s.id, !s.saved))
            toast.success(s.saved ? "Removed from shortlist." : "Added to shortlist.");
          else toast.error("Could not update shortlist. Refresh and try again.");
        })
      }
    >
      {s.saved ? <Check /> : <Bookmark />}
      {s.saved ? "Saved" : "Shortlist"}
    </Button>
  );
}
function Badges({ s }: { s: Candidate }) {
  return s.badges.length ? (
    <div className="flex flex-wrap gap-1">
      {s.badges.map((b) => (
        <Badge key={b} variant="secondary">
          <ShieldCheck />
          {b}
        </Badge>
      ))}
    </div>
  ) : (
    <>—</>
  );
}
function Profile({ s }: { s: Candidate }) {
  const preview = useContext(PreviewSave);
  const [open, setOpen] = useState(false);
  const metrics = [
    ["PLATO rank", s.rank ? "#" + fmt(s.rank) : "—"],
    ["Skill score", fmt(s.score, "%")],
    ["Industry match", fmt(s.match, "%")],
    ["LeetCode solved", fmt(s.leetcode)],
    ["GitHub contributions", fmt(s.github)],
    ["Assessment", fmt(s.assessment, "%")],
    ["Mock score", fmt(s.mock)],
    ...skills.map((name, i) => [name, fmt(s.skills[i], "%")]),
  ];
  const details = (
    <div className="grid gap-3">
      {" "}
      <dl className="grid gap-2 text-sm">
        {metrics.map(([k, v]) => (
          <div className="flex justify-between border-b pb-1" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="text-sm font-medium">Verified skill badges</h3>
      <Badges s={s} />
    </div>
  );
  if (!preview)
    return (
      <>
        <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
          View profile
        </Button>
        <ProfileCardDialog userId={open ? s.id : null} onClose={() => setOpen(false)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {[
                s.college,
                roles.find(([id]) => id === s.role)?.[1],
                stages[s.stage],
                s.match === null ? null : fmt(s.match, "%") + " match",
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <Save s={s} />
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-medium">Recruitment scores</summary>
            {details}
          </details>
        </ProfileCardDialog>
      </>
    );
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          View profile
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {s.name}
            {" · Sample profile"}
          </DialogTitle>
          <DialogDescription>
            {[s.college, roles.find(([id]) => id === s.role)?.[1], stages[s.stage]]
              .filter(Boolean)
              .join(" · ")}
          </DialogDescription>
        </DialogHeader>
        {details}
        <Save s={s} />
      </DialogContent>
    </Dialog>
  );
}
export function Candidates({ rows, shortlist }: { rows: Candidate[]; shortlist: boolean }) {
  const preview = useContext(PreviewSave);
  const [search, setSearch] = useState(""),
    [stage, setStage] = useState(""),
    [page, setPage] = useState(0);
  const term = search.trim().toLowerCase();
  const results = rows.filter(
    (s) =>
      (!stage || s.stage === Number(stage)) &&
      [s.name, s.college, ...s.badges].some((t) => t?.toLowerCase().includes(term)),
  );
  const last = Math.max(0, Math.ceil(results.length / 10) - 1),
    current = Math.min(page, last);
  return (
    <Card className="min-w-0 gap-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5">
        <h2 className="text-lg font-semibold tracking-tight">
          {shortlist ? "Saved students" : "Top candidates"}{" "}
          <span className="text-sm font-normal text-muted-foreground">({fmt(results.length)})</span>
          {preview && (
            <Badge variant="secondary" className="ml-2">
              Sample data
            </Badge>
          )}
        </h2>
        <div className="flex min-w-0 flex-wrap gap-2">
          <label className="relative min-w-0">
            <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
            <Input
              aria-label="Search candidates"
              placeholder="Name, college or badge"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="h-10 pl-9 text-sm"
            />
          </label>
          <select
            className="max-w-full rounded-lg border bg-card px-3 py-2 text-sm"
            aria-label="Filter by readiness"
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All readiness levels</option>
            {stages.map((s, i) => (
              <option value={i} key={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
      {results.length ? (
        <>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                {[
                  "Student",
                  "PLATO rank",
                  "Skill score",
                  "Match",
                  "Readiness",
                  "LeetCode solved",
                  "GitHub contributions",
                  "Aptitude",
                  "Assessment",
                  "Verified badges",
                  "Actions",
                ].map((h) => (
                  <TableHead
                    className={h === "Actions" ? "hidden lg:table-cell px-4 text-xs" : "px-4 text-xs"}
                    key={h}
                  >
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.slice(current * 10, current * 10 + 10).map((s) => (
                <TableRow key={s.id} className="*:px-4 *:py-3">
                  <TableCell>
                    <strong className="font-medium">{s.name}</strong>
                    <div className="text-xs text-muted-foreground">{s.college ?? "Unaffiliated"}</div>
                    <div className="mt-2 flex gap-1 lg:hidden">
                      <Profile s={s} />
                      <Save s={s} />
                    </div>
                  </TableCell>
                  <TableCell>{s.rank ? "#" + fmt(s.rank) : "—"}</TableCell>
                  <TableCell>{fmt(s.score, "%")}</TableCell>
                  <TableCell>{fmt(s.match, "%")}</TableCell>
                  <TableCell>{stages[s.stage]}</TableCell>
                  <TableCell>{fmt(s.leetcode)}</TableCell>
                  <TableCell>{fmt(s.github)}</TableCell>
                  <TableCell>{fmt(s.skills[2], "%")}</TableCell>
                  <TableCell>{fmt(s.assessment, "%")}</TableCell>
                  <TableCell>
                    <Badges s={s} />
                  </TableCell>
                  <TableCell className="sticky right-0 hidden bg-card lg:table-cell">
                    <Profile s={s} />
                    <Save s={s} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {last > 0 && (
            <div className="flex items-center justify-end gap-2 px-4 text-xs">
              <Button
                size="sm"
                variant="outline"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                Previous
              </Button>
              {current + 1} / {last + 1}
              <Button
                size="sm"
                variant="outline"
                disabled={current === last}
                onClick={() => setPage(current + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="px-5 py-6 text-center text-muted-foreground">
          {shortlist && !rows.length
            ? "No saved students in this selection."
            : "No candidates match this selection."}
        </p>
      )}
    </Card>
  );
}
