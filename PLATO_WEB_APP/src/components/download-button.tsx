"use client";

import { DownloadIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Builds = Partial<Record<"windows" | "linux" | "mac" | "arm" | "intel", string>>;
type Hints = { getHighEntropyValues(keys: string[]): Promise<{ architecture?: string }> };

export function installerFor(builds: Builds, agent: string, architecture?: string) {
  if (/Android|iPhone|iPad|iPod|CrOS/i.test(agent)) return;
  if (/Windows/i.test(agent)) return builds.windows;
  if (/Linux/i.test(agent)) return builds.linux;
  if (/Macintosh|Mac OS X/i.test(agent)) {
    if (builds.mac) return builds.mac;
    if (architecture === "arm") return builds.arm;
    if (architecture === "x86") return builds.intel;
    return "choose-mac";
  }
}

export function DownloadButton({ builds }: { builds: Builds }) {
  const [choosing, setChoosing] = useState(false);
  const [showLinuxSetup, setShowLinuxSetup] = useState(false);

  async function download() {
    const hints = (navigator as Navigator & { userAgentData?: Hints }).userAgentData;
    const agent = navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent) ? "iPad" : navigator.userAgent;
    let url = installerFor(builds, agent);
    if (url === "choose-mac" && hints) {
      const details = await hints.getHighEntropyValues(["architecture"]).catch(() => undefined);
      url = installerFor(builds, agent, details?.architecture);
    }
    if (url === "choose-mac" && (builds.arm || builds.intel)) return setChoosing(true);
    if (!url || url === "choose-mac") {
      toast.error("No Plato installer is available for this device.");
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = "";
    link.click();
    setShowLinuxSetup(url.endsWith("plato-local-linux-x64.sh"));
  }

  if (choosing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {builds.arm && <Button asChild><a download href={builds.arm}>Apple silicon</a></Button>}
        {builds.intel && <Button asChild><a download href={builds.intel}>Intel Mac</a></Button>}
        <Button variant="ghost" onClick={() => setChoosing(false)}>Cancel</Button>
      </div>
    );
  }

  return (
    <div className="max-w-xs space-y-2">
      <Button id="setup" className="scroll-mt-20" type="button" onClick={download}><DownloadIcon />Download Plato</Button>
      {showLinuxSetup && (
        <div role="status" className="space-y-2 text-sm text-muted-foreground">
          <p>When the download finishes, run this once in a terminal to install or update Plato Exam.</p>
          <code className="block rounded bg-muted p-2 text-xs break-all select-all">sh ~/Downloads/plato-local-linux-x64.sh</code>
          <p>Use the saved filename if it differs. Then select <strong>Enter test</strong> and allow your browser to open Plato.</p>
        </div>
      )}
    </div>
  );
}
