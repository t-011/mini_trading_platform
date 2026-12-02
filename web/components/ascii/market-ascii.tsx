"use client";

import { useState } from "react";
import { AsciiCanvas } from "@/components/ascii/ascii-canvas";
import { createMarketScene } from "@/components/ascii/scenes";
import { useStream } from "@/lib/live/hooks";

type MarketAsciiProps = { stockId?: string; history: number[]; className?: string };

export function MarketAscii({ stockId, history, className }: MarketAsciiProps) {
  const [scene] = useState(() => createMarketScene(history, !stockId || history.length < 2));
  useStream(stockId, (message) => {
    if (message.Type === "trade") scene.push(message.Trade.Price);
  });
  return <AsciiCanvas scene={scene} className={className} />;
}
