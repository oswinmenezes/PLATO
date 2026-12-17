import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TestAppDownload() {
  return (
    <div className="grid justify-items-start gap-2">
      <p>Try a local demo exam. This unsigned Windows preview uses your camera and microphone. It cannot enter live tests or sync scores.</p>
      <Button asChild variant="outline" size="sm">
        <a href="https://github.com/Elvin-Machado/plato/releases/latest/download/Plato-Setup.exe">
          <DownloadIcon />
          Download Windows preview (.exe)
        </a>
      </Button>
    </div>
  );
}
