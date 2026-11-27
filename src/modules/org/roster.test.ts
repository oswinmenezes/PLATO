import { describe, expect, it } from "vitest";
import { csvCell, parseCsv } from "@/lib/csv";
import { parseRoster } from "./roster";

describe("csv", () => {
  it("handles quotes, commas, CRLF and BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([["a", "b"], ["x, y", 'say "hi"']]);
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
  });
});

describe("parseRoster", () => {
  const header = "Name,Email,USN,Department,Graduation Date,CGPA,Backlogs\n";
  it("validates rows and flags duplicates", () => {
    const r = parseRoster(
      header +
        "Anu,anu@x.test,1RC21CS001,CSE,2027-06-30,8.4,0\n" +
        "Bad,not-an-email,1RC21CS002,CSE,30/06/2027,11,\n" +
        "Dup,,1rc21cs001,CSE,2027-06-30,7,0\n",
    );
    expect(r.headerError).toBeNull();
    expect(r.rows[0].errors).toEqual([]);
    expect(r.rows[0].data?.cgpa).toBe(8.4);
    expect(r.rows[1].errors.join(" ")).toMatch(/email.*graduation_date.*cgpa/);
    expect(r.rows[2].errors).toEqual(["usn: duplicate of line 2"]);
  });

  it("reports missing columns", () => {
    expect(parseRoster("name,usn\nA,1").headerError).toBe("Missing column(s): email, department, graduation_date, cgpa, backlogs.");
  });
});

import { rosterTemplate } from "./template";

describe("rosterTemplate", () => {
  it("makes N valid rows that pass the importer's own validation", () => {
    for (const n of [1, 5, 10]) {
      const r = parseRoster(rosterTemplate(n, ["a@x.test", "b@x.test"]));
      expect(r.headerError).toBeNull();
      expect(r.rows).toHaveLength(n);
      expect(r.rows.every((x) => x.errors.length === 0)).toBe(true);
    }
  });

  it("cycles the given emails and falls back to example.com", () => {
    const withEmails = parseRoster(rosterTemplate(3, ["a@x.test", "b@x.test"]));
    expect(withEmails.rows.map((r) => r.raw.email)).toEqual(["a@x.test", "b@x.test", "a@x.test"]);
    expect(parseRoster(rosterTemplate(1)).rows[0].raw.email).toBe("aarav.sharma@example.com");
  });
});
