"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { placeOrder, type OrderState } from "@/lib/actions/orders";
import { useLastPrice } from "@/lib/live/hooks";
import { money, toCents } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Side } from "@/lib/types";

type OrderTicketProps = { stockId: string; symbol: string; lastPrice: number | null; cash: number };

export function OrderTicket({ stockId, symbol, lastPrice, cash }: OrderTicketProps) {
  const [state, action] = useActionState<OrderState, FormData>(placeOrder, {});
  const live = useLastPrice(stockId, lastPrice);
  const [side, setSide] = useState<Side>("buy");
  const [quantity, setQuantity] = useState("10");
  const [price, setPrice] = useState(lastPrice ? (lastPrice / 100).toFixed(2) : "");

  const total = (Number(quantity) || 0) * (toCents(price) || 0);
  const overBudget = side === "buy" && total > cash;

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="stockId" value={stockId} />
      <fieldset className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        <legend className="sr-only">Side</legend>
        {(["buy", "sell"] as const).map((option) => (
          <label
            key={option}
            className={cn(
              "cursor-pointer rounded-md py-2 text-center text-sm font-medium capitalize transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring",
              side === option
                ? option === "buy"
                  ? "bg-positive text-white shadow-sm"
                  : "bg-negative text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name="side"
              value={option}
              checked={side === option}
              onChange={() => setSide(option)}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </fieldset>

      <Field label="Shares" htmlFor="quantity">
        <Input
          id="quantity"
          name="quantity"
          inputMode="numeric"
          pattern="[0-9]*"
          required
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          className="font-mono"
        />
      </Field>

      <Field
        label="Limit price"
        htmlFor="price"
        hint={
          live !== null && (
            <button type="button" className="font-mono underline-offset-4 hover:underline" onClick={() => setPrice((live / 100).toFixed(2))}>
              last {money(live)}, use it
            </button>
          )
        }
      >
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-muted-foreground">$</span>
          <Input
            id="price"
            name="price"
            inputMode="decimal"
            pattern="[0-9]+(\.[0-9]{1,2})?"
            required
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className="pl-7 font-mono"
          />
        </div>
      </Field>

      <dl className="grid gap-1 rounded-lg border border-border p-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{side === "buy" ? "Reserves up to" : "Proceeds at limit"}</dt>
          <dd className={cn("font-mono tabular-nums", overBudget && "text-negative")}>{money(total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Cash available</dt>
          <dd className="font-mono tabular-nums">{money(cash)}</dd>
        </div>
      </dl>

      <FormMessage error={state.error} message={state.message} />
      <SubmitButton size="lg" variant={side === "buy" ? "secondary" : "primary"} pendingLabel="Sending…">
        {side === "buy" ? "Buy" : "Sell"} {symbol}
      </SubmitButton>
    </form>
  );
}
