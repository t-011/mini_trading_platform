import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Empty } from "@/components/ui/empty";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { CancelOrder } from "@/components/trading/cancel-order";
import { money, when } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  open: "primary",
  filled: "positive",
  canceled: "neutral",
  rejected: "negative",
};

type OrdersTableProps = { orders: Order[]; symbols: Map<string, string>; emptyTitle: string };

export function OrdersTable({ orders, symbols, emptyTitle }: OrdersTableProps) {
  if (orders.length === 0) return <Empty title={emptyTitle} />;
  return (
    <Table>
      <thead>
        <tr>
          <Th>Placed</Th>
          <Th>Stock</Th>
          <Th>Side</Th>
          <Th className="text-right">Limit</Th>
          <Th className="text-right">Filled</Th>
          <Th>Status</Th>
          <Th>
            <span className="sr-only">Actions</span>
          </Th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <Tr key={order.ID}>
            <Td className="text-muted-foreground">{when(order.CreatedAt)}</Td>
            <Td className="font-medium">{symbols.get(order.StockID) ?? "—"}</Td>
            <Td className={order.Side === "buy" ? "text-positive" : "text-negative"}>{order.Side}</Td>
            <Td className="text-right font-mono">{money(order.Price)}</Td>
            <Td className="text-right font-mono">
              {order.Filled}/{order.Qty}
            </Td>
            <Td>
              <Badge tone={STATUS_TONE[order.Status]}>{order.Status}</Badge>
            </Td>
            <Td className="w-0 py-1 text-right">{order.Status === "open" && <CancelOrder orderId={order.ID} />}</Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
