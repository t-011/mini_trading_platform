import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { PriceChart } from "@/components/charts/price-chart";
import { HoldingsTable } from "@/components/trading/holdings-table";
import { OrdersTable } from "@/components/trading/orders-table";
import { LastPrice } from "@/components/live/last-price";
import { LiveTape } from "@/components/live/live-tape";
import { AutoRefresh } from "@/components/live/auto-refresh";
import { Card, CardHeader } from "@/components/ui/card";
import { Stat, toneOf } from "@/components/ui/stat";
import { buttonClasses } from "@/components/ui/button";
import { getPortfolio, listOrders } from "@/lib/server/account";
import { findTradableStock, getBars } from "@/lib/server/stocks";
import { symbolsById } from "@/lib/server/symbols";
import { rangeWindow } from "@/lib/ranges";
import { money, signedMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const [portfolio, orders, symbols, mini] = await Promise.all([
    getPortfolio(),
    listOrders(50),
    symbolsById(),
    findTradableStock(),
  ]);
  const window = rangeWindow("1D");
  const bars = mini ? await getBars(mini.ID, window.interval, window.from, window.to) : [];

  const invested = portfolio.Holdings.reduce((sum, holding) => sum + holding.MarketValue, 0);
  const unrealized = portfolio.Holdings.reduce((sum, holding) => sum + holding.Unrealized, 0);
  const openOrders = orders.filter((order) => order.Status === "open");

  return (
    <>
      <AutoRefresh everyMs={5000} />
      <PageHeader title="Overview" description="Your paper account at a glance." />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Total equity" value={money(portfolio.Cash + invested)} />
        <Stat label="Cash" value={money(portfolio.Cash)} detail="after reservations for open buys" />
        <Stat label="Invested" value={money(invested)} detail={`${portfolio.Holdings.length} positions`} />
        <Stat label="Unrealized P/L" value={signedMoney(unrealized)} tone={toneOf(unrealized)} />
      </div>

      {mini && (
        <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
          <Card>
            <CardHeader
              title={
                <span className="flex items-baseline gap-3">
                  {mini.Symbol}
                  <LastPrice stockId={mini.ID} initial={bars.at(-1)?.Close ?? null} className="text-base" />
                </span>
              }
              description={`${mini.Name} · today, one-minute candles`}
              action={
                <Link href={`/dashboard/stocks/${mini.ID}`} className={buttonClasses("primary", "sm")}>
                  Trade
                </Link>
              }
            />
            <PriceChart stockId={mini.ID} bars={bars} interval={window.interval} live className="h-72 px-2 pb-2" />
          </Card>
          <Card className="overflow-hidden">
            <CardHeader title="Tape" description="Every print, as it happens." />
            <LiveTape stockId={mini.ID} className="mt-3 max-h-72 overflow-hidden" />
          </Card>
        </div>
      )}

      <Card>
        <CardHeader title="Holdings" />
        <div className="mt-3">
          <HoldingsTable holdings={portfolio.Holdings} />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Open orders"
          action={
            <Link href="/dashboard/orders" className="text-xs text-muted-foreground hover:text-foreground">
              All orders →
            </Link>
          }
        />
        <div className="mt-3">
          <OrdersTable orders={openOrders} symbols={symbols} emptyTitle="No open orders" />
        </div>
      </Card>
    </>
  );
}
