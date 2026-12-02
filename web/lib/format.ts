const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" });
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const ratioFormat = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export const money = (cents: number) => usd.format(cents / 100);

export const compactMoney = (cents: number) => compactUsd.format(cents / 100);

export const signedMoney = (cents: number) => (cents > 0 ? "+" : "") + money(cents);

export const percent = (fraction: number) => percentFormat.format(fraction);

export const quantity = (value: number | string) => decimal.format(Number(value));

export const ratio = (fraction: number) => ratioFormat.format(fraction);

export const when = (iso: string) => dateTime.format(new Date(iso));

export const day = (iso: string) => dateOnly.format(new Date(iso));

export const clockTime = (iso: string) => clock.format(new Date(iso));

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export const toCents = (dollars: string) => Math.round(Number(dollars) * 100);
