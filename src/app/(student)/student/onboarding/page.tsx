import { redirect } from "next/navigation";

/** Onboarding moved to /welcome (a sign-up step without the dashboard). */
export default function OnboardingRedirect() {
  redirect("/welcome");
}
