import { redirect } from "next/navigation";

/** Old name: keep bookmarks working after Calendar became Planner. */
export default function CalendarRedirect() {
  redirect("/student/planner");
}
