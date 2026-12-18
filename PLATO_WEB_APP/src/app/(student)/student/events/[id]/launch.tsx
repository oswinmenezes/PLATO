"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { launchAction } from "../actions";

export function Launch({ id, starts, ends }: { id: string; starts: string; ends: string }) {
  const [pending, run] = useTransition();
  const [error, setError] = useState("");
  const [launchUrl, setLaunchUrl] = useState("");
  const [phase, setPhase] = useState<"waiting" | "live" | "closed">("waiting");

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setPhase(now >= Date.parse(ends) ? "closed" : now >= Date.parse(starts) ? "live" : "waiting");
    };
    check();
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
  }, [starts, ends]);

  function enter() {
    run(async () => {
      setError("");
      setLaunchUrl("");
      try {
        const result = await launchAction(id);
        if (!result.url) return setError(result.error || "Unable to launch.");
        // Some browsers require a fresh click after the server issues the ticket.
        setLaunchUrl(result.url);
        window.location.assign(result.url);
      } catch {
        setError("Could not connect. Please try again.");
      }
    });
  }

  return (
    <div className="grid min-w-0 gap-2 text-sm">
      <Button disabled={pending || phase !== "live"} onClick={enter}>
        {pending
          ? "Opening Plato…"
          : phase === "closed"
            ? "Test ended"
            : phase === "waiting"
              ? "Available at the start time"
              : "Enter test"}
      </Button>
      {error && (
        <p role="alert" className="max-w-xs text-destructive">
          {error}
        </p>
      )}
      {launchUrl && phase === "live" && (
        <p role="status" className="max-w-xs text-muted-foreground">
          Allow your browser to open Plato. If nothing happens,{" "}
          <a className="underline" href={launchUrl}>open Plato Exam</a> or{" "}
          <Link className="underline" href="/student/events#setup">install it first</Link>.
        </p>
      )}
    </div>
  );
}
