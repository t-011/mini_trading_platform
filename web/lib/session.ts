const secure = process.env.NODE_ENV === "production";
const prefix = secure ? "__Host-" : "";

export const ACCESS_COOKIE = `${prefix}mtp_access`;
export const REFRESH_COOKIE = `${prefix}mtp_refresh`;
export const EMAIL_COOKIE = `${prefix}mtp_email`;
export const THEME_COOKIE = "mtp_theme";

export const ACCESS_MAX_AGE = 55 * 60;
export const REFRESH_MAX_AGE = 60 * 24 * 60 * 60;

export const SESSION_COOKIES = [ACCESS_COOKIE, REFRESH_COOKIE, EMAIL_COOKIE];

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge };
}

export const EXPIRED = cookieOptions(0);

export function safeNextPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}
