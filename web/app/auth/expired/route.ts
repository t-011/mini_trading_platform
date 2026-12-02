import { NextResponse, type NextRequest } from "next/server";
import { EXPIRED, SESSION_COOKIES } from "@/lib/session";

export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  for (const name of SESSION_COOKIES) response.cookies.set(name, "", EXPIRED);
  return response;
}
