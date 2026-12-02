import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { listStocks } from "@/lib/server/stocks";
import { isTradable } from "@/lib/types";

export const metadata: Metadata = { title: "Markets" };

export default async function MarketsPage() {
  const stocks = (await listStocks()).toSorted((a, b) => Number(isTradable(b)) - Number(isTradable(a)));
  return (
    <>
      <PageHeader title="Markets" description="Trade stocks on our exchange. Public stocks are read-only, for charts and backtests." />
      <Card>
        {stocks.length === 0 ? (
          <Empty title="No stocks listed" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Symbol</Th>
                <Th>Name</Th>
                <Th>Exchange</Th>
                <Th>Type</Th>
                <Th>Access</Th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((stock) => (
                <Tr key={stock.ID}>
                  <Td>
                    <Link href={`/dashboard/stocks/${stock.ID}`} className="font-mono font-semibold hover:text-primary">
                      {stock.Symbol}
                    </Link>
                  </Td>
                  <Td>{stock.Name}</Td>
                  <Td className="font-mono text-xs text-muted-foreground">{stock.Exchange}</Td>
                  <Td className="text-muted-foreground">{stock.AssetType}</Td>
                  <Td>
                    <Badge tone={isTradable(stock) ? "primary" : "neutral"}>{isTradable(stock) ? "tradable" : "read-only"}</Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
