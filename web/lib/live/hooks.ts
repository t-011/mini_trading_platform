"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { liveStream } from "@/lib/live/stream";
import type { LiveTrade, StreamMessage } from "@/lib/types";

export function useStream(stockId: string | undefined, onMessage: (message: StreamMessage) => void) {
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  });
  useEffect(() => {
    if (!stockId) return;
    return liveStream().subscribe(stockId, (message) => handler.current(message));
  }, [stockId]);
}

export function useStreamConnected() {
  return useSyncExternalStore(
    (notify) => liveStream().onStatus(notify),
    () => liveStream().connected,
    () => false,
  );
}

export function useLastPrice(stockId: string | undefined, initial: number | null) {
  const [price, setPrice] = useState(initial);
  useStream(stockId, (message) => {
    setPrice(message.Type === "trade" ? message.Trade.Price : message.Bar.Close);
  });
  return price;
}

export function useTape(stockId: string | undefined, size = 30) {
  const [trades, setTrades] = useState<(LiveTrade & { key: number })[]>([]);
  const counter = useRef(0);
  useStream(stockId, (message) => {
    if (message.Type !== "trade") return;
    const key = counter.current++;
    setTrades((current) => [{ ...message.Trade, key }, ...current].slice(0, size));
  });
  return trades;
}
