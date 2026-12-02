import "server-only";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/go";
import { callGoAsUser } from "@/lib/server/session";
import { isUuid } from "@/lib/validate";
import type { Backtest } from "@/lib/types";

export async function listBacktests() {
  const { Backtests } = await callGoAsUser<{ Backtests: Backtest[] | null }>("/v1/backtests?limit=50");
  return Backtests ?? [];
}

export async function getBacktest(id: string) {
  if (!isUuid(id)) notFound();
  try {
    return (await callGoAsUser<{ Backtest: Backtest }>(`/v1/backtests/${id}`)).Backtest;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
