"use server";

import { redirect } from "next/navigation";
import { callGoAsUser } from "@/lib/server/session";
import { field, isDate, isUuid, positiveCents, positiveInt } from "@/lib/validate";
import { userMessage } from "@/lib/actions/errors";
import type { Backtest, BacktestInterval, Strategy } from "@/lib/types";

export type BacktestFormState = { error?: string };

const INTERVALS: BacktestInterval[] = ["minute", "hour", "day", "week"];
const MAX_CASH_CENTS = 100_000_000_000;

function readStrategy(form: FormData): Strategy | null {
  const kind = field(form, "kind");
  if (kind === "buy_and_hold") return { Kind: kind };
  if (kind === "sma_cross") {
    const fast = positiveInt(field(form, "fast"), 1000);
    const slow = positiveInt(field(form, "slow"), 1000);
    return fast && slow ? { Kind: kind, Fast: fast, Slow: slow } : null;
  }
  if (kind === "rsi") {
    const period = positiveInt(field(form, "period"), 1000);
    const oversold = Number(field(form, "oversold"));
    const overbought = Number(field(form, "overbought"));
    return period ? { Kind: kind, Period: period, Oversold: oversold, Overbought: overbought } : null;
  }
  return null;
}

export async function submitBacktest(_previous: BacktestFormState, form: FormData): Promise<BacktestFormState> {
  const stockId = field(form, "stockId");
  const from = field(form, "from");
  const to = field(form, "to");
  const interval = field(form, "interval") as BacktestInterval;
  const cash = positiveCents(field(form, "cash"), MAX_CASH_CENTS);
  const strategy = readStrategy(form);

  if (!isUuid(stockId)) return { error: "Pick a stock." };
  if (!strategy) return { error: "Fill in the strategy's settings with whole numbers." };
  if (!isDate(from) || !isDate(to) || from > to) return { error: "Pick a start date on or before the end date." };
  if (!INTERVALS.includes(interval)) return { error: "Pick a bar interval." };
  if (cash === null) return { error: "Starting cash must be a positive dollar amount." };

  let backtest: Backtest;
  try {
    ({ Backtest: backtest } = await callGoAsUser<{ Backtest: Backtest }>("/v1/backtests", {
      method: "POST",
      body: { StockID: stockId, Strategy: strategy, From: from, To: to, Interval: interval, Cash: cash },
    }));
  } catch (error) {
    return { error: userMessage(error) };
  }
  redirect(`/dashboard/backtests/${backtest.ID}`);
}
