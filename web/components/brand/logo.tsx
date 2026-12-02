import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-mono text-sm font-semibold tracking-tight", className)}>
      <span aria-hidden="true" className="grid size-6 place-items-center rounded-md bg-primary text-[11px] text-primary-foreground">
        m/
      </span>
      <span>
        mini<span className="text-primary">/</span>exchange
      </span>
    </Link>
  );
}
