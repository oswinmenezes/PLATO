"use client";

import { CopyIcon, MailPlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatDate } from "@/lib/time";
import type { PendingInvite, StaffMember } from "@/modules/org/service";
import { changeRoleAction, inviteStaffAction, removeStaffAction, revokeInviteAction } from "../actions";

const ROLE = { registrar: "Registrar", placement_officer: "Placement officer" } as const;

export function StaffManager({
  members,
  invites,
  me,
  isRegistrar,
  tz,
}: {
  members: StaffMember[];
  invites: PendingInvite[];
  me: string;
  isRegistrar: boolean;
  tz: string;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("placement_officer");
  const [link, setLink] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ status: string; message?: string; link?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.status === "success") {
        toast.success(r.message);
        if (r.link) setLink(r.link);
      } else toast.error(r.message ?? "Something went wrong.");
    });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Team</CardTitle>
          <CardDescription>Registrars manage students and staff. Placement officers can view student records.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {members.map((m) => (
              <li key={m.userId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {m.name ?? "Staff member"}
                    {m.userId === me && <span className="text-muted-foreground"> (you)</span>}
                  </span>
                  {m.email && (
                    <a href={`mailto:${m.email}`} className="block truncate text-sm text-muted-foreground hover:text-foreground hover:underline">
                      {m.email}
                    </a>
                  )}
                  <span className="block text-xs text-muted-foreground">Since {formatDate(m.since, tz)}</span>
                </span>
                {isRegistrar ? (
                  <div className="flex gap-2">
                    <Select value={m.role} onValueChange={(v) => run(() => changeRoleAction(m.userId, v))}>
                      <SelectTrigger aria-label={`Role of ${m.name ?? "staff member"}`} className="w-44" disabled={pending}>
                        <SelectValue>{ROLE[m.role]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="registrar">Registrar</SelectItem>
                        <SelectItem value="placement_officer">Placement officer</SelectItem>
                      </SelectContent>
                    </Select>
                    {m.userId !== me && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${m.name ?? "staff member"}`}
                        disabled={pending}
                        onClick={() => run(() => removeStaffAction(m.userId))}
                      >
                        <Trash2Icon />
                      </Button>
                    )}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">{ROLE[m.role]}</span>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {isRegistrar && (
        <Card>
          <CardHeader>
            <CardTitle>Invite staff</CardTitle>
            <CardDescription>They sign up (as College) or log in with this email, then open the invite link.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form
              className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  const r = await inviteStaffAction(email, role);
                  if (r.status === "success") setEmail("");
                  return r;
                });
              }}
            >
              <Field>
                <FieldLabel htmlFor="invite-email">Email</FieldLabel>
                <Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="officer@college.edu" />
              </Field>
              <Field>
                <FieldLabel htmlFor="invite-role">Role</FieldLabel>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger id="invite-role" className="w-full">
                    <SelectValue>{ROLE[role as keyof typeof ROLE]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="placement_officer">Placement officer</SelectItem>
                    <SelectItem value="registrar">Registrar</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Button type="submit" disabled={pending || !email}>
                {pending ? <Spinner /> : <MailPlusIcon />}
                Invite
              </Button>
            </form>

            {link && (
              <Alert>
                <AlertTitle>Send this invite link</AlertTitle>
                <AlertDescription className="flex flex-col gap-2">
                  <code className="break-all rounded bg-muted px-2 py-1 text-xs text-foreground">{link}</code>
                  <span>It is shown only once and expires in 7 days.</span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    onClick={() => {
                      void navigator.clipboard?.writeText(link);
                      toast.success("Copied.");
                    }}
                  >
                    <CopyIcon />
                    Copy link
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {invites.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Pending invites</p>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {invites.map((i) => (
                    <li key={i.id} className="flex items-center gap-2 p-2.5 text-sm">
                      <span className="min-w-0 flex-1 truncate">
                        {i.email} · {ROLE[i.role as keyof typeof ROLE]}
                        <span className="text-muted-foreground"> · expires {formatDate(i.expiresAt, tz)}</span>
                      </span>
                      <Button variant="ghost" size="icon" aria-label={`Revoke invite for ${i.email}`} disabled={pending} onClick={() => run(() => revokeInviteAction(i.id))}>
                        <XIcon />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
