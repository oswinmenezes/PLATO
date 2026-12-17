import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { TestAppDownload } from "./test-app-download";

const render = () => renderToStaticMarkup(createElement(TestAppDownload));
afterEach(() => vi.unstubAllEnvs());

it("shows each published desktop build with its platform label", () => {
  vi.stubEnv("PLATO_WINDOWS_URL", "/win.exe");
  vi.stubEnv("PLATO_MAC_URL", "");
  vi.stubEnv("PLATO_MAC_ARM64_URL", "/apple.dmg");
  vi.stubEnv("PLATO_MAC_X64_URL", "/intel.dmg");
  vi.stubEnv("PLATO_LINUX_URL", "/linux.deb");
  const html = render();
  for (const url of ["/win.exe", "/apple.dmg", "/intel.dmg", "/linux.deb"]) {
    expect(html).toContain('href="' + url + '"');
  }
  expect(html).toContain("Apple silicon");
  expect(html).toContain("Intel");
  expect(html).not.toContain("localhost");
});

it("uses one universal Mac installer when configured", () => {
  vi.stubEnv("PLATO_MAC_URL", "/universal.dmg");
  vi.stubEnv("PLATO_MAC_X64_URL", "/intel.dmg");
  const html = render();
  expect(html).toContain('href="/universal.dmg"');
  expect(html).not.toContain('href="/intel.dmg"');
});
