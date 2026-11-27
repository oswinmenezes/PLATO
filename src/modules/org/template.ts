import { csvCell } from "@/lib/csv";
import { ROSTER_COLUMNS } from "./roster";

const SAMPLES = [
  ["Aarav Sharma", "Computer Science", "8.72", "0"],
  ["Diya Pai", "Computer Science", "9.15", "0"],
  ["Rohan D'Souza", "Computer Science", "7.48", "1"],
  ["Ananya Shetty", "Information Science", "8.05", "0"],
  ["Karthik Rao", "Information Science", "6.90", "2"],
  ["Sneha Kamath", "Electronics and Communication", "8.31", "0"],
  ["Fernandes, Joel", "Electronics and Communication", "7.12", "0"],
  ["Meghana Bhat", "Mechanical Engineering", "7.85", "1"],
  ["Prajwal Nayak", "Civil Engineering", "6.45", "3"],
  ["Riya Menon", "Artificial Intelligence and Machine Learning", "9.40", "0"],
] as const;

const DEPT_CODE: Record<string, string> = {
  "Computer Science": "CS",
  "Information Science": "IS",
  "Electronics and Communication": "EC",
  "Mechanical Engineering": "ME",
  "Civil Engineering": "CV",
  "Artificial Intelligence and Machine Learning": "AI",
};

/**
 * Sample roster CSV with `count` students. Emails cycle through `emails`
 * (local testing) or fall back to name@example.com.
 */
export function rosterTemplate(count: number, emails: string[] = []): string {
  const rows = SAMPLES.slice(0, Math.max(1, Math.min(count, SAMPLES.length))).map(([name, dept, cgpa, backlogs], i) => {
    const email = emails.length
      ? emails[i % emails.length]
      : `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com`;
    const usn = `4SO22${DEPT_CODE[dept]}${String(i + 1).padStart(3, "0")}`;
    const grad = i === SAMPLES.length - 1 ? "2027-06-30" : "2026-06-30";
    return [name, email, usn, dept, grad, cgpa, backlogs].map(csvCell).join(",");
  });
  return `${ROSTER_COLUMNS.join(",")}\n${rows.join("\n")}\n`;
}
