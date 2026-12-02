"use client";

import { useStreamConnected } from "@/lib/live/hooks";
import { cn } from "@/lib/cn";

export function LiveStatus({ className }: { className?: string }) {
  const connected = useStreamConnected();
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground", className)}>
      <span className={cn("size-1.5 rounded-full", connected ? "animate-pulse bg-positive" : "bg-muted-foreground/40")} />
      {connected ? "live" : "offline"}
    </span>
  );
}
