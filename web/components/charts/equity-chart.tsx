"use client";

import { useEffect, useRef } from "react";
import { AreaSeries, createChart, createSeriesMarkers, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { areaOptions, chartOptions, toSeconds } from "@/components/charts/theme";
import { cssColor, useTheme } from "@/lib/live/colors";
import { cn } from "@/lib/cn";
import type { BacktestResult } from "@/lib/types";

type EquityChartProps = { result: BacktestResult; className?: string };

export function EquityChart({ result, className }: EquityChartProps) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Area"> | null>(null);
  const theme = useTheme();

  useEffect(() => {
    if (!container.current) return;
    chart.current = createChart(container.current, chartOptions());
    series.current = chart.current.addSeries(AreaSeries, areaOptions());
    return () => {
      chart.current?.remove();
      chart.current = null;
      series.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chart.current || !series.current) return;
    chart.current.applyOptions(chartOptions());
    series.current.applyOptions(areaOptions());
    series.current.setData(result.Equity.map((point) => ({ time: toSeconds(point.Time) as UTCTimestamp, value: point.Value })));
    const markers = createSeriesMarkers(
      series.current,
      result.Fills.map((fill) => ({
        time: toSeconds(fill.Time) as UTCTimestamp,
        position: fill.Side === "buy" ? ("belowBar" as const) : ("aboveBar" as const),
        shape: fill.Side === "buy" ? ("arrowUp" as const) : ("arrowDown" as const),
        color: cssColor(fill.Side === "buy" ? "--positive" : "--negative"),
        text: fill.Side === "buy" ? "B" : "S",
      })),
    );
    chart.current.timeScale().fitContent();
    return () => markers.detach();
  }, [result, theme]);

  return <div ref={container} className={cn("h-80 w-full", className)} />;
}
