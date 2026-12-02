"use server";

import { refresh } from "next/cache";
import { callGoAsUser } from "@/lib/server/session";
import { field, isUuid, positiveCents, positiveInt } from "@/lib/validate";
import { money } from "@/lib/format";
import { userMessage } from "@/lib/actions/errors";

export type OrderState = { error?: string; message?: string };

const MAX_SHARES = 1_000_000;
const MAX_PRICE_CENTS = 100_000_000;

export async function placeOrder(_previous: OrderState, form: FormData): Promise<OrderState> {
  const stockId = field(form, "stockId");
  const side = field(form, "side");
  const shares = positiveInt(field(form, "quantity"), MAX_SHARES);
  const price = positiveCents(field(form, "price"), MAX_PRICE_CENTS);
  if (!isUuid(stockId) || (side !== "buy" && side !== "sell")) return { error: "Pick a stock and a side." };
  if (shares === null) return { error: "Quantity must be a whole number of shares." };
  if (price === null) return { error: "Enter a limit price in dollars, like 100.25." };

  try {
    await callGoAsUser("/v1/orders", {
      method: "POST",
      body: { StockID: stockId, Side: side, Quantity: String(shares), Price: price },
    });
  } catch (error) {
    return { error: userMessage(error) };
  }
  refresh();
  return { message: `${side === "buy" ? "Buy" : "Sell"} ${shares} @ ${money(price)} sent.` };
}

export async function cancelOrder(form: FormData) {
  const orderId = positiveInt(field(form, "orderId"), Number.MAX_SAFE_INTEGER);
  if (orderId === null) return;
  try {
    await callGoAsUser(`/v1/orders/${orderId}`, { method: "DELETE" });
  } catch (error) {
    userMessage(error);
  }
  refresh();
}
