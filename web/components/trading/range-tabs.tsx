import Link from "next/link";
import { RANGES, type RangeKey } from "@/lib/ranges";
import { cn } from "@/lib/cn";

export function RangeTabs({ basePath, active }: { basePath: string; active: RangeKey }) {
  return (
    <nav aria-label="Chart range" className="flex gap-1 rounded-lg bg-muted p-1">
      {(Object.keys(RANGES) as RangeKey[]).map((key) => (
        <Link
          key={key}
          href={`${basePath}?range=${key}`}
          scroll={false}
          aria-current={key === active ? "true" : undefined}
          className={cn(
            "rounded-md px-3 py-1 font-mono text-xs transition-colors",
            key === active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {key}
        </Link>
      ))}
    </nav>
  );
}
