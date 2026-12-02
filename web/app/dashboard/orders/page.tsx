import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { OrdersTable } from "@/components/trading/orders-table";
import { FillsTable } from "@/components/trading/fills-table";
import { AutoRefresh } from "@/components/live/auto-refresh";
import { Card, CardHeader } from "@/components/ui/card";
import { listOrders, listTrades } from "@/lib/server/account";
import { symbolsById } from "@/lib/server/symbols";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  const [orders, trades, symbols] = await Promise.all([listOrders(100), listTrades(100), symbolsById()]);
  const open = orders.filter((order) => order.Status === "open");
  const closed = orders.filter((order) => order.Status !== "open");
  return (
    <>
      <AutoRefresh everyMs={5000} />
      <PageHeader title="Orders" description="Open orders keep their cash or shares reserved until they fill or you cancel." />
      <Card>
        <CardHeader title="Open" description={`${open.length} working on the book`} />
        <div className="mt-3">
          <OrdersTable orders={open} symbols={symbols} emptyTitle="Nothing working right now" />
        </div>
      </Card>
      <Card>
        <CardHeader title="Fills" description="Your side of every match, newest first." />
        <div className="mt-3">
          <FillsTable trades={trades} symbols={symbols} />
        </div>
      </Card>
      <Card>
        <CardHeader title="History" description="Filled, canceled and rejected orders." />
        <div className="mt-3">
          <OrdersTable orders={closed} symbols={symbols} emptyTitle="No closed orders yet" />
        </div>
      </Card>
    </>
  );
}
