import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type StatProps = { label: string; value: ReactNode; detail?: ReactNode; tone?: "positive" | "negative" | "neutral" };

export function Stat({ label, value, detail, tone = "neutral" }: StatProps) {
  return (
    <div className="grid gap-1 rounded-xl border border-border bg-card p-5 shadow-sm">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          "font-mono text-2xl font-semibold tabular-nums",
          tone === "positive" && "text-positive",
          tone === "negative" && "text-negative",
        )}
      >
        {value}
      </p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

export function toneOf(value: number) {
  return value > 0 ? "positive" : value < 0 ? "negative" : "neutral";
}
