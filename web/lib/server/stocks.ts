import "server-only";
import { notFound } from "next/navigation";
import { ApiError, callGo } from "@/lib/go";
import { isTradable, type Bar, type BarInterval, type Stock } from "@/lib/types";
import { isUuid } from "@/lib/validate";

export async function listStocks(search = "") {
  const query = new URLSearchParams({ search, limit: "100" });
  const { Stocks } = await callGo<{ Stocks: Stock[] }>(`/v1/stocks?${query}`);
  return Stocks ?? [];
}

export async function findTradableStock() {
  return (await listStocks()).find(isTradable) ?? null;
}

export async function getStock(id: string) {
  if (!isUuid(id)) notFound();
  try {
    return (await callGo<{ Stock: Stock }>(`/v1/stocks/${id}`)).Stock;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function getBars(id: string, interval: BarInterval, from: string, to: string) {
  const query = new URLSearchParams({ interval, from, to });
  const { Bars } = await callGo<{ Bars: Bar[] | null }>(`/v1/stocks/${id}/bars?${query}`);
  return Bars ?? [];
}
