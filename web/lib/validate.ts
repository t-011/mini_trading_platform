const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const isUuid = (value: string) => UUID.test(value);

export const isEmail = (value: string) => value.length <= 254 && EMAIL.test(value);

export const isDate = (value: string) => DATE.test(value) && !Number.isNaN(Date.parse(value));

export function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function positiveInt(value: string, max: number) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= max ? number : null;
}

export function positiveCents(dollars: string, maxCents: number) {
  if (!/^\d+(\.\d{1,2})?$/.test(dollars)) return null;
  const cents = Math.round(Number(dollars) * 100);
  return cents > 0 && cents <= maxCents ? cents : null;
}
