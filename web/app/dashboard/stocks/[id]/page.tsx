import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { PriceChart } from "@/components/charts/price-chart";
import { OrderTicket } from "@/components/trading/order-ticket";
import { OrdersTable } from "@/components/trading/orders-table";
import { RangeTabs } from "@/components/trading/range-tabs";
import { LastPrice } from "@/components/live/last-price";
import { LiveStatus } from "@/components/live/live-status";
import { LiveTape } from "@/components/live/live-tape";
import { AutoRefresh } from "@/components/live/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { getPortfolio, listOrders } from "@/lib/server/account";
import { getBars, getStock } from "@/lib/server/stocks";
import { parseRange, rangeWindow } from "@/lib/ranges";
import { isTradable } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/dashboard/stocks/[id]">): Promise<Metadata> {
  const { id } = await params;
  const stock = await getStock(id);
  return { title: stock.Symbol };
}

export default async function StockPage({ params, searchParams }: PageProps<"/dashboard/stocks/[id]">) {
  const { id } = await params;
  const stock = await getStock(id);
  const tradable = isTradable(stock);
  const range = parseRange((await searchParams).range, tradable ? "1D" : "1M");
  const window = rangeWindow(range);

  const [bars, portfolio, orders] = await Promise.all([
    getBars(stock.ID, window.interval, window.from, window.to),
    tradable ? getPortfolio() : null,
    tradable ? listOrders(100) : [],
  ]);
  const last = bars.at(-1)?.Close ?? null;
  const openOrders = orders.filter((order) => order.StockID === stock.ID && order.Status === "open");

  return (
    <>
      {tradable && <AutoRefresh everyMs={5000} />}
      <PageHeader
        title={
          <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            {stock.Symbol}
            <LastPrice stockId={stock.ID} initial={last} className="text-2xl" />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            {stock.Name}
            <Badge tone={tradable ? "primary" : "neutral"}>{tradable ? "tradable" : "read-only"}</Badge>
            <span className="font-mono text-xs">{stock.Exchange}</span>
            <LiveStatus />
          </span>
        }
        actions={<RangeTabs basePath={`/dashboard/stocks/${stock.ID}`} active={range} />}
      />

      <div className={tradable ? "grid gap-6 xl:grid-cols-[1fr_22rem]" : "grid gap-6"}>
        <Card className="min-w-0">
          {bars.length === 0 ? (
            <Empty title="No prices in this range yet">Try a longer range, or check back once it trades.</Empty>
          ) : (
            <PriceChart stockId={stock.ID} bars={bars} interval={window.interval} live className="h-[28rem] p-2" />
          )}
        </Card>

        {tradable && portfolio && (
          <Card>
            <CardHeader title="Place a limit order" description="Buys reserve the full limit up front." />
            <CardContent>
              <OrderTicket stockId={stock.ID} symbol={stock.Symbol} lastPrice={last} cash={portfolio.Cash} />
            </CardContent>
          </Card>
        )}
      </div>

      {tradable ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
          <Card>
            <CardHeader title={`Your open ${stock.Symbol} orders`} />
            <div className="mt-3">
              <OrdersTable orders={openOrders} symbols={new Map([[stock.ID, stock.Symbol]])} emptyTitle="No open orders" />
            </div>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader title="Tape" />
            <LiveTape stockId={stock.ID} className="mt-3" />
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="text-sm text-muted-foreground">
            {stock.Symbol} trades on {stock.Exchange}, not on our exchange, so it&apos;s read-only here. Prices are
            one-minute bars from the market-data feed. You can still backtest strategies on it.
          </CardContent>
        </Card>
      )}
    </>
  );
}
