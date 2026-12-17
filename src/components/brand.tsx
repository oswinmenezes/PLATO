import { GraduationCapIcon } from "lucide-react";
import Link from "next/link";

export function Brand({ href = "/", subtitle }: { href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 text-lg font-semibold tracking-tight transition-opacity hover:opacity-80">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <GraduationCapIcon className="size-5" />
      </span>
      <span className="flex flex-col items-start">
        <span className="leading-5">PLATO</span>
        {subtitle && <span className="text-xs font-normal tracking-normal text-muted-foreground">{subtitle}</span>}
      </span>
    </Link>
  );
}
