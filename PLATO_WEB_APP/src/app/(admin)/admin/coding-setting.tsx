"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { setCodingTestMode } from "./coding-setting-action";

export function CodingSetting({ enabled }: { enabled: boolean | null }) {
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader>
        <CardTitle>GitHub and LeetCode verification</CardTitle>
        <CardDescription>
          {enabled === null
            ? "Settings unavailable. Refresh to retry."
            : enabled
              ? "Testing is on. Students can reuse public handles without a bio code. Test stats stay private and disappear when verification resumes."
              : "Bio codes are required. Disable verification to test multiple student accounts with the same public handle."}
        </CardDescription>
        <Button
          className="mt-3 w-fit"
          variant="outline"
          disabled={pending || enabled === null}
          onClick={() =>
            start(async () => {
              if (await setCodingTestMode(!enabled)) {
                toast.success(enabled ? "Verification enabled." : "Test mode enabled.");
              } else toast.error("Unable to update verification.");
            })
          }
        >
          {pending ? "Saving…" : enabled ? "Enable verification" : "Disable verification for testing"}
        </Button>
      </CardHeader>
    </Card>
  );
}
