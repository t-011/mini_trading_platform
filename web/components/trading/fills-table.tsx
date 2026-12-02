import { Empty } from "@/components/ui/empty";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { money, quantity, when } from "@/lib/format";
import type { Trade } from "@/lib/types";

export function FillsTable({ trades, symbols }: { trades: Trade[]; symbols: Map<string, string> }) {
  if (trades.length === 0) return <Empty title="No fills yet" />;
  return (
    <Table>
      <thead>
        <tr>
          <Th>Time</Th>
          <Th>Stock</Th>
          <Th>Side</Th>
          <Th className="text-right">Shares</Th>
          <Th className="text-right">Price</Th>
          <Th className="text-right">Total</Th>
        </tr>
      </thead>
      <tbody>
        {trades.map((trade) => (
          <Tr key={trade.ID}>
            <Td className="text-muted-foreground">{when(trade.Timestamp)}</Td>
            <Td className="font-medium">{symbols.get(trade.StockID) ?? "—"}</Td>
            <Td className={trade.Type === "buy" ? "text-positive" : "text-negative"}>{trade.Type}</Td>
            <Td className="text-right font-mono">{quantity(trade.Qty)}</Td>
            <Td className="text-right font-mono">{money(trade.Price)}</Td>
            <Td className="text-right font-mono">{money(Number(trade.Qty) * trade.Price)}</Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
