import { existsSync } from "node:fs";
import { DownloadIcon, LaptopIcon, MonitorIcon, TerminalSquareIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

function localFile(filename: string) {
  if (process.env.NODE_ENV !== "development" || !existsSync(`public/downloads/${filename}`)) return;
  return `/downloads/${filename}`;
}

export function TestAppDownload() {
  const windows = process.env.PLATO_WINDOWS_URL || localFile("plato-local-win32-x64.zip");
  const linux = process.env.PLATO_LINUX_URL || localFile("plato-local-linux.tar.gz");
  const universal = process.env.PLATO_MAC_URL;
  const mac = universal
    ? [{ label: "Universal", url: universal }]
    : [
        { label: "Apple silicon", url: process.env.PLATO_MAC_ARM64_URL || localFile("plato-local-darwin-arm64.zip") },
        { label: "Intel", url: process.env.PLATO_MAC_X64_URL || localFile("plato-local-darwin-x64.zip") },
      ];
  const platforms = [
    {
      name: "Windows",
      icon: MonitorIcon,
      steps: process.env.PLATO_WINDOWS_URL
        ? "Run the installer, then open Plato from Start."
        : "Extract the entire ZIP, keep the folder together and open Plato.exe once.",
      builds: [{ label: "Windows x64", url: windows }],
    },
    {
      name: "macOS",
      icon: LaptopIcon,
      steps: "Check About This Mac for your chip. Move Plato to Applications and open it once.",
      builds: mac,
    },
    {
      name: "Linux",
      icon: TerminalSquareIcon,
      steps: process.env.PLATO_LINUX_URL
        ? "Install the package for your distribution and open Plato once."
        : "Extract the archive. Inside the Plato folder, run sh register-linux.sh and keep the folder in place.",
      builds: [{ label: "Linux x64", url: linux }],
    },
  ];
  const isLocal = platforms.some((p) => p.builds.some((b) => b.url?.startsWith("/downloads/plato-local-")));

  return (
    <div id="setup" className="@container space-y-4 text-sm">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight">Plato Exam App</h2>
        <p className="text-muted-foreground">
          Install once on this computer. Use Enter test on the website for every proctored quiz or assessment. Practice quizzes stay in your browser.
        </p>
      </div>
      <div className="grid gap-3 @3xl:grid-cols-3">
        {platforms.map(({ name, icon: Icon, steps, builds }) => {
          const available = builds.filter((b) => b.url);
          return (
            <section key={name} className="flex min-w-0 flex-col gap-3 rounded-xl border bg-muted/25 p-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <Icon className="size-5" />
                {name}
              </h3>
              <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                {available.length ? steps : "Contact your organizer for this installer."}
              </p>
              <div className="flex flex-wrap gap-2">
                {available.map(({ label, url }) => (
                  <Button key={label} asChild size="sm" className="flex-1">
                    <a href={url} download aria-label={`Download Plato for ${name} (${label})`}>
                      <DownloadIcon />
                      {label}
                    </a>
                  </Button>
                ))}
                {!available.length && (
                  <Button size="sm" disabled className="w-full">
                    Unavailable
                  </Button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {isLocal && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Local test builds connect to localhost:3000 on this computer. Windows and macOS may block these builds because
          they lack publisher signatures.
        </p>
      )}
      <ol className="list-decimal space-y-2 pl-5 text-muted-foreground marker:font-semibold">
        <li>
          Register for the event. At the start time, select{" "}
          <strong className="text-foreground">Enter test</strong> and allow your browser to open the app. Your student account and assessment transfer automatically.
        </li>
        <li>
          Read the rules and allow camera and microphone access. Sit alone in good light, disconnect extra displays and
          complete the face check.
        </li>
        <li>
          Stay in full screen until submission unlocks. Use Submit to review the result screen or Exit to submit and
          close. At the deadline, Plato submits the latest saved answers.
        </li>
      </ol>
    </div>
  );
}
