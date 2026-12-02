import { isoDate } from "@/lib/format";
import type { BarInterval } from "@/lib/types";

export const RANGES = {
  "1D": { interval: "minute", days: 1 },
  "1W": { interval: "hour", days: 7 },
  "1M": { interval: "day", days: 31 },
  "1Y": { interval: "week", days: 365 },
} satisfies Record<string, { interval: BarInterval; days: number }>;

export type RangeKey = keyof typeof RANGES;

export function parseRange(value: unknown, fallback: RangeKey): RangeKey {
  return typeof value === "string" && value in RANGES ? (value as RangeKey) : fallback;
}

export function rangeWindow(key: RangeKey, now = new Date()) {
  const { interval, days } = RANGES[key];
  return { interval, from: isoDate(new Date(now.getTime() - days * 86_400_000)), to: isoDate(now) };
}
