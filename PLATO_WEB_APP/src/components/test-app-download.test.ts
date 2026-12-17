import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TestAppDownload } from "./test-app-download";
import { installerFor } from "./download-button";

it("shows a single download action without setup panels", () => {
  const html = renderToStaticMarkup(createElement(TestAppDownload));
  expect(html.match(/<button\b/g)).toHaveLength(1);
  expect(html).toContain("Download Plato");
  expect(html).not.toContain("<details");
});

const builds = { windows: "/win.exe", linux: "/linux.deb", arm: "/arm.dmg", intel: "/intel.dmg" };

it("selects the installer for the current desktop", () => {
  expect(installerFor(builds, "Windows NT 10.0")).toBe(builds.windows);
  expect(installerFor(builds, "X11; Linux x86_64")).toBe(builds.linux);
  expect(installerFor(builds, "Macintosh", "arm")).toBe(builds.arm);
  expect(installerFor(builds, "Macintosh", "x86")).toBe(builds.intel);
  expect(installerFor(builds, "Macintosh")).toBe("choose-mac");
  expect(installerFor({ ...builds, mac: "/universal.dmg" }, "Macintosh")).toBe("/universal.dmg");
});

it("never substitutes the wrong installer", () => {
  expect(installerFor(builds, "Linux; Android")).toBeUndefined();
  expect(installerFor(builds, "iPhone; like Mac OS X")).toBeUndefined();
  expect(installerFor({}, "Windows NT")).toBeUndefined();
});
