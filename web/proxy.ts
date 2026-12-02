import { NextResponse, type NextRequest } from "next/server";
import { ApiError, callGo } from "@/lib/go";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, EXPIRED, REFRESH_COOKIE, SESSION_COOKIES, cookieOptions } from "@/lib/session";

const STREAM_URL = process.env.NEXT_PUBLIC_STREAM_URL ?? "ws://localhost:8099/v1/stream";
const isDev = process.env.NODE_ENV === "development";

function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${new URL(STREAM_URL).origin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

type Refresh = { token?: string; rejected: boolean };

async function refreshAccessToken(refreshToken: string | undefined): Promise<Refresh> {
  if (!refreshToken) return { rejected: true };
  try {
    const { Token } = await callGo<{ Token: string }>("/v1/refresh", { method: "POST", token: refreshToken });
    return { token: Token, rejected: false };
  } catch (error) {
    return { rejected: error instanceof ApiError && error.status === 401 };
  }
}

function redirectToLogin(request: NextRequest, clearSession: boolean) {
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  const response = NextResponse.redirect(login);
  if (clearSession) for (const name of SESSION_COOKIES) response.cookies.set(name, "", EXPIRED);
  return response;
}

export async function proxy(request: NextRequest) {
  let refreshedToken: string | undefined;
  if (request.nextUrl.pathname.startsWith("/dashboard") && !request.cookies.has(ACCESS_COOKIE)) {
    const refresh = await refreshAccessToken(request.cookies.get(REFRESH_COOKIE)?.value);
    if (!refresh.token) return redirectToLogin(request, refresh.rejected);
    refreshedToken = refresh.token;
    request.cookies.set(ACCESS_COOKIE, refreshedToken);
  }

  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce);
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  if (refreshedToken) response.cookies.set(ACCESS_COOKIE, refreshedToken, cookieOptions(ACCESS_MAX_AGE));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
