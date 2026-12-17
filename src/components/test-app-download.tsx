import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TestAppDownload() {
  return (
    <div className="@container">
      <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:gap-8">
        <div className="max-w-prose space-y-1.5">
          <h2 className="text-lg font-semibold tracking-tight">Plato Exam App for Windows</h2>
          <p className="text-sm text-muted-foreground">
            Assessments will take place in the Plato Exam App. Download the Windows preview to try a demo exam.
          </p>
          <p className="text-xs text-muted-foreground">Unsigned installer · 297 MB · Demo only · Uses your camera and microphone</p>
        </div>
        <Button asChild className="w-full @2xl:w-auto">
          <a href="https://github.com/Elvin-Machado/plato/releases/latest/download/Plato-Setup.exe">
            <DownloadIcon /> Download 
          </a>
        </Button>
      </div>
    </div>
  );
}
