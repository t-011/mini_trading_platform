import "server-only";
import { listStocks } from "@/lib/server/stocks";

export async function symbolsById() {
  return new Map((await listStocks()).map((stock) => [stock.ID, stock.Symbol]));
}
