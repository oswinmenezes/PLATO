"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { VerifiedTick } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { createClient } from "@/lib/supabase/client";

/** Supabase returns a raw (un-encoded) SVG data URL; encode it so it is a valid image src. */
function toSvgDataUrl(qr: string) {
  const svg = qr.slice(qr.indexOf(",") + 1).trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

type Mode =
  | { kind: "loading" }
  | { kind: "enroll"; factorId: string; qr: string; secret: string }
  | { kind: "verify"; factorId: string }
  | { kind: "failed"; message: string };

/**
 * TOTP multi-factor authentication. First visit: scan a QR code with an
 * authenticator app and confirm a code. Later visits: enter a code.
 * Completing it raises the session to aal2, which the database requires for
 * every Plato admin action.
 */
export function MfaForm() {
  const [supabase] = useState(createClient);
  const started = useRef(false);
  const [mode, setMode] = useState<Mode>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) return setMode({ kind: "failed", message: "Could not load your security settings." });

      const verified = data.totp.find((f) => f.status === "verified");
      if (verified) return setMode({ kind: "verify", factorId: verified.id });

      // Clear half-finished enrollments so a fresh QR code can be issued.
      for (const f of data.all.filter((f) => f.factor_type === "totp" && f.status !== "verified")) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const enrolled = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "PLATO authenticator",
      });
      if (enrolled.error) {
        return setMode({ kind: "failed", message: "Could not start authenticator setup." });
      }
      setMode({
        kind: "enroll",
        factorId: enrolled.data.id,
        qr: toSvgDataUrl(enrolled.data.totp.qr_code),
        secret: enrolled.data.totp.secret,
      });
    })();
  }, [supabase]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (mode.kind !== "enroll" && mode.kind !== "verify") return;
    setPending(true);
    setError(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: mode.factorId, code });
    if (error) {
      setPending(false);
      setCode("");
      setError("That code did not work. Check the time on your phone and try the newest code.");
      return;
    }
    // /auth/continue is a Route Handler, so this must be a full navigation
    // (it also makes the server read the upgraded aal2 session cookie).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/auth/continue");
  }

  if (mode.kind === "loading") {
    return (
      <div className="flex flex-col items-center gap-4" aria-busy="true">
        <Skeleton className="size-44" />
        <Skeleton className="h-9 w-64" />
      </div>
    );
  }
  if (mode.kind === "failed") {
    return (
      <Alert variant="destructive">
        <AlertDescription>{mode.message} Please reload the page.</AlertDescription>
      </Alert>
    );
  }

  return (
    <form onSubmit={verify}>
      <FieldGroup>
        {mode.kind === "enroll" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="text-sm text-muted-foreground">
              Scan this QR code with an authenticator app (Google Authenticator, Microsoft
              Authenticator, 1Password, etc.).
            </p>
            <div className="rounded-lg bg-white p-2">
              <Image src={mode.qr} alt="QR code for your authenticator app" width={176} height={176} unoptimized />
            </div>
            <FieldDescription>
              Can&apos;t scan? Enter this key instead:
              <code className="mt-1 block break-all rounded bg-muted px-2 py-1 font-mono text-xs text-foreground">
                {mode.secret}
              </code>
            </FieldDescription>
          </div>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Field className="items-center">
          <FieldLabel htmlFor="mfa-code">6-digit code from your app</FieldLabel>
          <InputOTP
            id="mfa-code"
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            value={code}
            onChange={setCode}
            autoFocus
            autoComplete="one-time-code"
          >
            <InputOTPGroup>
              {Array.from({ length: 6 }, (_, i) => (
                <InputOTPSlot key={i} index={i} />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </Field>
        <Button type="submit" className="w-full" disabled={pending || code.length !== 6}>
          {pending ? <Spinner /> : <VerifiedTick />}
          {mode.kind === "enroll" ? "Turn on and continue" : "Verify"}
        </Button>
      </FieldGroup>
    </form>
  );
}
