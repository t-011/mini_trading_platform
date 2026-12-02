import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { BacktestForm } from "@/components/backtests/backtest-form";
import { BacktestList } from "@/components/backtests/backtest-list";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { listBacktests } from "@/lib/server/backtests";
import { listStocks } from "@/lib/server/stocks";
import { isoDate } from "@/lib/format";
import { isTradable } from "@/lib/types";

export const metadata: Metadata = { title: "Backtests" };

export default async function BacktestsPage() {
  const [stocks, backtests] = await Promise.all([listStocks(), listBacktests()]);
  const symbols = new Map(stocks.map((stock) => [stock.ID, stock.Symbol]));
  const now = new Date();
  return (
    <>
      <PageHeader
        title="Backtests"
        description="Run a strategy over a stock's price history. Runs queue up and a worker picks them up within a second."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[26rem_1fr]">
        <Card>
          <CardHeader title="New run" />
          <CardContent>
            <BacktestForm
              stocks={stocks}
              defaultStockId={stocks.find((stock) => !isTradable(stock))?.ID ?? stocks[0]?.ID}
              defaultFrom={isoDate(new Date(now.getTime() - 365 * 86_400_000))}
              defaultTo={isoDate(now)}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Your runs" />
          <div className="mt-3">
            <BacktestList backtests={backtests} symbols={symbols} />
          </div>
        </Card>
      </div>
    </>
  );
}
