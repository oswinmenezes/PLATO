import Link from "next/link";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";

/** Slim top header for the public landing page and auth screens. */
export function SiteHeader({ showAuthLinks = true }: { showAuthLinks?: boolean }) {
  return (
    <header className="sticky top-0 z-40 h-16 w-full shrink-0 border-b bg-background/80 backdrop-blur-xl">
      <div className="flex h-full w-full items-center justify-between gap-2 px-5 sm:px-8">
        <Brand />
        <nav className="flex items-center gap-1">
          {showAuthLinks && (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
