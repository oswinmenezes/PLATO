import { existsSync } from "node:fs";
import { DownloadButton } from "./download-button";

function localFile(filename: string) {
  if (process.env.NODE_ENV !== "development" || !existsSync(`public/downloads/${filename}`)) return;
  return `/downloads/${filename}`;
}

export function TestAppDownload() {
  return (
    <DownloadButton builds={{
      windows: process.env.PLATO_WINDOWS_URL || localFile("plato-local-win32-x64.exe"),
      linux: process.env.PLATO_LINUX_URL || localFile("plato-local-linux-x64.sh"),
      mac: process.env.PLATO_MAC_URL,
      arm: process.env.PLATO_MAC_ARM64_URL || localFile("plato-local-darwin-arm64.zip"),
      intel: process.env.PLATO_MAC_X64_URL || localFile("plato-local-darwin-x64.zip"),
    }} />
  );
}
