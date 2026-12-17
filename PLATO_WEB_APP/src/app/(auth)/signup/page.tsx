import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardSkeleton } from "../_components/auth-card-skeleton";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up · PLATO" };

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignupForm />
    </Suspense>
  );
}
