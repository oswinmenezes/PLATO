import { MonitorIcon } from "lucide-react";

/**
 * PLATO is desktop/laptop only (min supported width 1024px).
 * Below that, the app is hidden and this notice is shown instead.
 */
export function DesktopOnlyNotice() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background p-6 text-center lg:hidden">
      <MonitorIcon className="size-10 text-primary" aria-hidden />
      <h1 className="text-lg font-semibold">Please use a desktop or laptop</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        PLATO is built for larger screens. Open it on a desktop or laptop
        browser (at least 1024px wide) to continue.
      </p>
    </div>
  );
}
