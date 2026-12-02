"use client";

import { ColorType, type ChartOptions, type DeepPartial } from "lightweight-charts";
import { cssColor } from "@/lib/live/colors";

export const formatCents = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function chartOptions(): DeepPartial<ChartOptions> {
  const grid = cssColor("--border", 0.6);
  return {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: "rgba(0,0,0,0)" },
      textColor: cssColor("--muted-foreground"),
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--font-mono"),
      fontSize: 11,
    },
    grid: { vertLines: { color: grid }, horzLines: { color: grid } },
    rightPriceScale: { borderColor: cssColor("--border") },
    timeScale: { borderColor: cssColor("--border"), timeVisible: true, secondsVisible: false },
    crosshair: {
      vertLine: { color: cssColor("--muted-foreground", 0.5), labelBackgroundColor: cssColor("--secondary") },
      horzLine: { color: cssColor("--muted-foreground", 0.5), labelBackgroundColor: cssColor("--secondary") },
    },
    localization: { priceFormatter: formatCents },
  };
}

export function candleOptions() {
  const up = cssColor("--positive");
  const down = cssColor("--negative");
  return { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false };
}

export function areaOptions() {
  return {
    lineColor: cssColor("--primary"),
    topColor: cssColor("--primary", 0.35),
    bottomColor: cssColor("--primary", 0),
    lineWidth: 2 as const,
  };
}

export const toSeconds = (iso: string) => Math.floor(Date.parse(iso) / 1000);
