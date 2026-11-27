"use client";

import { RouteIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { startRoadmapAction } from "./actions";

export function StartRoadmapButton({ roadmapId, label = "Start this roadmap" }: { roadmapId: string; label?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await startRoadmapAction(roadmapId);
          if (r.status === "error") toast.error(r.message);
        })
      }
    >
      {pending ? <Spinner /> : <RouteIcon />}
      {label}
    </Button>
  );
}
