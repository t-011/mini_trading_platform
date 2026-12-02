import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, callGo } from "@/lib/go";
import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE,
  EMAIL_COOKIE,
  EXPIRED,
  REFRESH_COOKIE,
  REFRESH_MAX_AGE,
  SESSION_COOKIES,
  cookieOptions,
} from "@/lib/session";

export type Session = { token: string; email: string };

type LoginResponse = { Email: string; Token: string; RefreshToken: string };

export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const token = jar.get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  return { token, email: jar.get(EMAIL_COOKIE)?.value ?? "" };
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function callGoAsUser<T>(path: string, options: Omit<Parameters<typeof callGo>[1], "token"> = {}) {
  const { token } = await requireSession();
  try {
    return await callGo<T>(path, { ...options, token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/auth/expired");
    throw error;
  }
}

export async function startSession(email: string, password: string) {
  const login = await callGo<LoginResponse>("/v1/login", { method: "POST", body: { Email: email, Password: password } });
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, login.Token, cookieOptions(ACCESS_MAX_AGE));
  jar.set(REFRESH_COOKIE, login.RefreshToken, cookieOptions(REFRESH_MAX_AGE));
  jar.set(EMAIL_COOKIE, login.Email, cookieOptions(REFRESH_MAX_AGE));
}

export async function endSession() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await callGo("/v1/revoke", { method: "POST", token: refreshToken }).catch(() => undefined);
  }
  for (const name of SESSION_COOKIES) jar.set(name, "", EXPIRED);
}
