import Link from "next/link";
import { Empty } from "@/components/ui/empty";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { money, quantity, signedMoney } from "@/lib/format";
import type { Holding } from "@/lib/types";

export function HoldingsTable({ holdings }: { holdings: Holding[] }) {
  if (holdings.length === 0) {
    return (
      <Empty title="No positions yet">
        <Link href="/dashboard/trade" className="underline underline-offset-4">
          Place your first order
        </Link>
      </Empty>
    );
  }
  return (
    <Table>
      <thead>
        <tr>
          <Th>Stock</Th>
          <Th className="text-right">Shares</Th>
          <Th className="text-right">Avg cost</Th>
          <Th className="text-right">Last</Th>
          <Th className="text-right">Value</Th>
          <Th className="text-right">P/L</Th>
        </tr>
      </thead>
      <tbody>
        {holdings.map((holding) => (
          <Tr key={holding.StockID}>
            <Td>
              <Link href={`/dashboard/stocks/${holding.StockID}`} className="font-medium hover:underline">
                {holding.Symbol}
              </Link>
              <span className="ml-2 text-xs text-muted-foreground">{holding.Name}</span>
            </Td>
            <Td className="text-right font-mono">{quantity(holding.Qty)}</Td>
            <Td className="text-right font-mono">{money(holding.AvgCost)}</Td>
            <Td className="text-right font-mono">{money(holding.LastClose)}</Td>
            <Td className="text-right font-mono">{money(holding.MarketValue)}</Td>
            <Td className={holding.Unrealized >= 0 ? "text-right font-mono text-positive" : "text-right font-mono text-negative"}>
              {signedMoney(holding.Unrealized)}
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
