import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { EquityChart } from "@/components/charts/equity-chart";
import { StatusBadge } from "@/components/backtests/status-badge";
import { strategyLabel } from "@/components/backtests/strategy-label";
import { AutoRefresh } from "@/components/live/auto-refresh";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Stat, toneOf } from "@/components/ui/stat";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button";
import { getBacktest } from "@/lib/server/backtests";
import { getStock } from "@/lib/server/stocks";
import { day, money, percent, ratio, when } from "@/lib/format";
import type { BacktestInterval, BacktestResult } from "@/lib/types";

export const metadata: Metadata = { title: "Backtest" };

function Results({ result, interval }: { result: BacktestResult; interval: BacktestInterval }) {
  const { Stats: stats } = result;
  const formatTime = interval === "day" || interval === "week" ? day : when;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Return" value={percent(stats.Return)} tone={toneOf(stats.Return)} />
        <Stat label="Buy and hold" value={percent(stats.BuyHold)} tone={toneOf(stats.BuyHold)} />
        <Stat label="Max drawdown" value={percent(-stats.MaxDrawdown)} tone={stats.MaxDrawdown > 0 ? "negative" : "neutral"} />
        <Stat label="Sharpe" value={stats.Sharpe.toFixed(2)} />
        <Stat label="Round trips" value={stats.Trades} />
        <Stat label="Win rate" value={ratio(stats.WinRate)} />
      </div>
      <Card>
        <CardHeader title="Equity" description="Account value at each bar's close. Arrows mark buys and sells." />
        <EquityChart result={result} className="h-96 p-2" />
      </Card>
      <Card>
        <CardHeader title="Fills" />
        <div className="mt-3">
          {result.Fills.length === 0 ? (
            <Empty title="The strategy never traded in this window" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Time</Th>
                  <Th>Side</Th>
                  <Th className="text-right">Shares</Th>
                  <Th className="text-right">Price</Th>
                </tr>
              </thead>
              <tbody>
                {result.Fills.map((fill) => (
                  <Tr key={`${fill.Time}-${fill.Side}`}>
                    <Td className="text-muted-foreground">{formatTime(fill.Time)}</Td>
                    <Td className={fill.Side === "buy" ? "text-positive" : "text-negative"}>{fill.Side}</Td>
                    <Td className="text-right font-mono">{fill.Qty}</Td>
                    <Td className="text-right font-mono">{money(fill.Price)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
    </>
  );
}

export default async function BacktestPage({ params }: PageProps<"/dashboard/backtests/[id]">) {
  const { id } = await params;
  const backtest = await getBacktest(id);
  const stock = await getStock(backtest.Params.StockID);
  const pending = backtest.Status === "queued" || backtest.Status === "running";

  return (
    <>
      {pending && <AutoRefresh everyMs={1000} />}
      <PageHeader
        title={strategyLabel(backtest.Params.Strategy)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{stock.Symbol}</span>·
            <span className="font-mono text-xs">
              {backtest.Params.From} → {backtest.Params.To}, {backtest.Params.Interval} bars, {money(backtest.Params.Cash)}
            </span>
            <StatusBadge status={backtest.Status} />
          </span>
        }
        actions={
          <Link href="/dashboard/backtests" className={buttonClasses("outline", "sm")}>
            New run
          </Link>
        }
      />
      {pending && (
        <Card>
          <CardContent className="grid place-items-center gap-2 py-16 text-center">
            <p className="animate-pulse font-mono text-sm text-muted-foreground">
              {backtest.Status === "queued" ? "[ waiting for a worker ]" : "[ simulating ]"}
            </p>
          </CardContent>
        </Card>
      )}
      {backtest.Status === "failed" && (
        <Card>
          <CardContent>
            <p role="alert" className="text-sm text-negative">
              {backtest.Error || "The run failed."}
            </p>
          </CardContent>
        </Card>
      )}
      {backtest.Status === "done" && backtest.Result && <Results result={backtest.Result} interval={backtest.Params.Interval} />}
    </>
  );
}
