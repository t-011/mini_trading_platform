import "server-only";
import { callGoAsUser } from "@/lib/server/session";
import type { Order, Portfolio, Trade } from "@/lib/types";

export async function getPortfolio() {
  const portfolio = await callGoAsUser<Portfolio>("/v1/portfolio");
  return { ...portfolio, Holdings: portfolio.Holdings ?? [] };
}

export async function listOrders(limit = 100) {
  const { Orders } = await callGoAsUser<{ Orders: Order[] | null }>(`/v1/orders?limit=${limit}`);
  return Orders ?? [];
}

export async function listTrades(limit = 100) {
  const { Trades } = await callGoAsUser<{ Trades: Trade[] | null }>(`/v1/trades?limit=${limit}`);
  return Trades ?? [];
}
