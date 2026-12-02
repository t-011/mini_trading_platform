"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { submitBacktest, type BacktestFormState } from "@/lib/actions/backtests";
import type { StrategyKind } from "@/lib/types";

const STRATEGIES: { kind: StrategyKind; label: string; summary: string }[] = [
  { kind: "sma_cross", label: "Moving-average cross", summary: "Buy when the fast average crosses above the slow one, sell when it crosses back." },
  { kind: "rsi", label: "RSI mean reversion", summary: "Buy when RSI drops below oversold, sell when it rises above overbought." },
  { kind: "buy_and_hold", label: "Buy and hold", summary: "Buy on the first bar and hold. The baseline to beat." },
];

type BacktestFormProps = {
  stocks: { ID: string; Symbol: string }[];
  defaultStockId?: string;
  defaultFrom: string;
  defaultTo: string;
};

export function BacktestForm({ stocks, defaultStockId, defaultFrom, defaultTo }: BacktestFormProps) {
  const [state, action] = useActionState<BacktestFormState, FormData>(submitBacktest, {});
  const [kind, setKind] = useState<StrategyKind>("sma_cross");
  const strategy = STRATEGIES.find((option) => option.kind === kind)!;

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Stock" htmlFor="stockId">
          <Select id="stockId" name="stockId" defaultValue={defaultStockId} required>
            {stocks.map((stock) => (
              <option key={stock.ID} value={stock.ID}>
                {stock.Symbol}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Strategy" htmlFor="kind">
          <Select id="kind" name="kind" value={kind} onChange={(event) => setKind(event.target.value as StrategyKind)}>
            {STRATEGIES.map((option) => (
              <option key={option.kind} value={option.kind}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">{strategy.summary}</p>

      {kind === "sma_cross" && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Fast window (bars)" htmlFor="fast">
            <Input id="fast" name="fast" type="number" min={1} max={1000} defaultValue={20} required className="font-mono" />
          </Field>
          <Field label="Slow window (bars)" htmlFor="slow">
            <Input id="slow" name="slow" type="number" min={2} max={1000} defaultValue={50} required className="font-mono" />
          </Field>
        </div>
      )}
      {kind === "rsi" && (
        <div className="grid grid-cols-3 gap-4">
          <Field label="Period" htmlFor="period">
            <Input id="period" name="period" type="number" min={2} max={1000} defaultValue={14} required className="font-mono" />
          </Field>
          <Field label="Oversold" htmlFor="oversold">
            <Input id="oversold" name="oversold" type="number" min={1} max={99} defaultValue={30} required className="font-mono" />
          </Field>
          <Field label="Overbought" htmlFor="overbought">
            <Input id="overbought" name="overbought" type="number" min={1} max={99} defaultValue={70} required className="font-mono" />
          </Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="From" htmlFor="from">
          <Input id="from" name="from" type="date" defaultValue={defaultFrom} required />
        </Field>
        <Field label="To" htmlFor="to">
          <Input id="to" name="to" type="date" defaultValue={defaultTo} required />
        </Field>
        <Field label="Bars" htmlFor="interval">
          <Select id="interval" name="interval" defaultValue="day">
            <option value="minute">1 minute</option>
            <option value="hour">1 hour</option>
            <option value="day">1 day</option>
            <option value="week">1 week</option>
          </Select>
        </Field>
      </div>

      <Field label="Starting cash" htmlFor="cash" hint="Trades whole shares at each signal bar's close, no fees.">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-muted-foreground">$</span>
          <Input id="cash" name="cash" inputMode="decimal" defaultValue="100000" required className="pl-7 font-mono" />
        </div>
      </Field>

      <FormMessage error={state.error} />
      <SubmitButton size="lg" pendingLabel="Queuing…">
        Run backtest
      </SubmitButton>
    </form>
  );
}
