"use client";

import { Button } from "@/components/ui/button";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <main className="m-auto max-w-md space-y-4 p-6 text-center" role="alert">
      <h1 className="text-xl font-semibold">This page couldn’t load</h1>
      <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
