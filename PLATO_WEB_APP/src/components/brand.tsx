import mark from "../app/apple-icon.png";
import Link from "next/link";

export function Brand({ href = "/", subtitle }: { href?: string; subtitle?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-1.5 text-lg font-semibold tracking-tight transition-opacity hover:opacity-80"
    >
      <span
        aria-hidden="true"
        className="size-10 shrink-0 bg-current"
        style={{
          maskImage: `url("${mark.src}")`,
          maskMode: "luminance",
          maskSize: "cover",
        }}
      />
      <span className="flex flex-col items-start">
        <span className="leading-5">PLATO</span>
        {subtitle && (
          <span className="text-xs font-normal tracking-normal text-muted-foreground">{subtitle}</span>
        )}
      </span>
    </Link>
  );
}
