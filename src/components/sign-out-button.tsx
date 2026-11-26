import { LogOutIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";

export function SignOutButton(props: Omit<ComponentProps<typeof Button>, "type">) {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="outline" {...props}>
        <LogOutIcon />
        Log out
      </Button>
    </form>
  );
}
