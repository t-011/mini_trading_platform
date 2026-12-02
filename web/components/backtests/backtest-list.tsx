import Link from "next/link";
import { Empty } from "@/components/ui/empty";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { StatusBadge } from "@/components/backtests/status-badge";
import { strategyLabel } from "@/components/backtests/strategy-label";
import { when } from "@/lib/format";
import type { Backtest } from "@/lib/types";

export function BacktestList({ backtests, symbols }: { backtests: Backtest[]; symbols: Map<string, string> }) {
  if (backtests.length === 0) return <Empty title="No backtests yet">Your runs show up here.</Empty>;
  return (
    <Table>
      <thead>
        <tr>
          <Th>Run</Th>
          <Th>Stock</Th>
          <Th>Window</Th>
          <Th>Status</Th>
        </tr>
      </thead>
      <tbody>
        {backtests.map((backtest) => (
          <Tr key={backtest.ID}>
            <Td>
              <Link href={`/dashboard/backtests/${backtest.ID}`} className="font-medium hover:text-primary">
                {strategyLabel(backtest.Params.Strategy)}
              </Link>
              <p className="text-xs text-muted-foreground">{when(backtest.CreatedAt)}</p>
            </Td>
            <Td className="font-mono">{symbols.get(backtest.Params.StockID) ?? "—"}</Td>
            <Td className="font-mono text-xs text-muted-foreground">
              {backtest.Params.From} → {backtest.Params.To} · {backtest.Params.Interval}
            </Td>
            <Td>
              <StatusBadge status={backtest.Status} />
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
