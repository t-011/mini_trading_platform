"use client";

import { useEffect, useRef, useState } from "react";
import { useLastPrice } from "@/lib/live/hooks";
import { money } from "@/lib/format";
import { cn } from "@/lib/cn";

type LastPriceProps = { stockId: string; initial: number | null; className?: string };

export function LastPrice({ stockId, initial, className }: LastPriceProps) {
  const price = useLastPrice(stockId, initial);
  const previous = useRef(price);
  const [direction, setDirection] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (price === null || previous.current === null || price === previous.current) return;
    setDirection(price > previous.current ? "up" : "down");
    previous.current = price;
    const timer = setTimeout(() => setDirection(null), 700);
    return () => clearTimeout(timer);
  }, [price]);

  return (
    <span
      className={cn(
        "font-mono tabular-nums transition-colors duration-500",
        direction === "up" && "text-positive",
        direction === "down" && "text-negative",
        className,
      )}
    >
      {price === null ? "—" : money(price)}
    </span>
  );
}
