"use client";

import { useTape } from "@/lib/live/hooks";
import { clockTime, money } from "@/lib/format";
import { cn } from "@/lib/cn";

type LiveTapeProps = { stockId: string; size?: number; className?: string };

export function LiveTape({ stockId, size = 14, className }: LiveTapeProps) {
  const trades = useTape(stockId, size);
  if (trades.length === 0) {
    return <p className={cn("px-5 py-6 font-mono text-xs text-muted-foreground", className)}>waiting for prints…</p>;
  }
  return (
    <ol className={cn("divide-y divide-border/60 font-mono text-xs", className)} aria-live="polite">
      {trades.map((trade) => (
        <li key={trade.key} className="grid grid-cols-[1fr_auto_auto] gap-4 px-5 py-1.5 tabular-nums">
          <span className="text-muted-foreground">{clockTime(trade.Time)}</span>
          <span className={trade.Side === "buy" ? "text-positive" : "text-negative"}>{money(trade.Price)}</span>
          <span className="w-10 text-right">{trade.Qty}</span>
        </li>
      ))}
    </ol>
  );
}
