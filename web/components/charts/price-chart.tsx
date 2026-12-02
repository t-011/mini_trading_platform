"use client";

import { useEffect, useMemo, useRef } from "react";
import { CandlestickSeries, createChart, type CandlestickData, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { candleOptions, chartOptions, toSeconds } from "@/components/charts/theme";
import { useStream } from "@/lib/live/hooks";
import { useTheme } from "@/lib/live/colors";
import { cn } from "@/lib/cn";
import type { Bar, BarInterval, StreamMessage } from "@/lib/types";

const LIVE_BUCKET_SECONDS: Partial<Record<BarInterval, number>> = { minute: 60, hour: 3600, day: 86400 };

type Candle = CandlestickData<UTCTimestamp>;

function toCandle(bar: Bar): Candle {
  return { time: toSeconds(bar.Bucket) as UTCTimestamp, open: bar.Open, high: bar.High, low: bar.Low, close: bar.Close };
}

function mergeUpdate(last: Candle | undefined, message: StreamMessage, bucketSeconds: number): Candle | null {
  const tick =
    message.Type === "trade"
      ? { time: toSeconds(message.Trade.Time), open: message.Trade.Price, high: message.Trade.Price, low: message.Trade.Price, close: message.Trade.Price }
      : { ...toCandle(message.Bar) };
  const bucket = (Math.floor(tick.time / bucketSeconds) * bucketSeconds) as UTCTimestamp;
  if (last && bucket < last.time) return null;
  if (last && bucket === last.time) {
    return { time: bucket, open: last.open, high: Math.max(last.high, tick.high), low: Math.min(last.low, tick.low), close: tick.close };
  }
  return { ...tick, time: bucket };
}

type PriceChartProps = {
  stockId: string;
  bars: Bar[];
  interval: BarInterval;
  live?: boolean;
  className?: string;
};

export function PriceChart({ stockId, bars, interval, live = false, className }: PriceChartProps) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const last = useRef<Candle | undefined>(undefined);
  const theme = useTheme();
  const candles = useMemo(() => bars.map(toCandle), [bars]);
  const bucketSeconds = LIVE_BUCKET_SECONDS[interval];

  useEffect(() => {
    if (!container.current) return;
    chart.current = createChart(container.current, chartOptions());
    series.current = chart.current.addSeries(CandlestickSeries, candleOptions());
    return () => {
      chart.current?.remove();
      chart.current = null;
      series.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.applyOptions(chartOptions());
    series.current?.applyOptions(candleOptions());
  }, [theme]);

  useEffect(() => {
    series.current?.setData(candles);
    last.current = candles.at(-1);
    chart.current?.timeScale().fitContent();
  }, [candles]);

  useStream(live && bucketSeconds ? stockId : undefined, (message) => {
    const candle = mergeUpdate(last.current, message, bucketSeconds ?? 60);
    if (!candle) return;
    last.current = candle;
    series.current?.update(candle);
  });

  return <div ref={container} className={cn("h-80 w-full", className)} />;
}
