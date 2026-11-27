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
