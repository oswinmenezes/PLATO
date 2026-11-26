"use client";

import { CalendarXIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { cancelEventAction } from "../actions";

export function CancelEventButton({ eventId, registered }: { eventId: string; registered: number }) {
  const [pending, start] = useTransition();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-destructive">
          <CalendarXIcon />
          Cancel event
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this event?</DialogTitle>
          <DialogDescription>
            {registered > 0
              ? `${registered} registered student${registered === 1 ? "" : "s"} will see it as cancelled.`
              : "Nobody has registered yet."}{" "}
            A cancelled event can&apos;t be reopened.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Keep event</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await cancelEventAction(eventId);
                if (r.status === "success") toast.success(r.message);
                else toast.error(r.message);
              })
            }
          >
            {pending && <Spinner />}
            Cancel event
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
