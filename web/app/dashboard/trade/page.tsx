import { redirect } from "next/navigation";
import { findTradableStock } from "@/lib/server/stocks";

export default async function TradePage() {
  const stock = await findTradableStock();
  redirect(stock ? `/dashboard/stocks/${stock.ID}` : "/dashboard/markets");
}
