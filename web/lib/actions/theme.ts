"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { THEME_COOKIE } from "@/lib/session";

export async function toggleTheme() {
  const jar = await cookies();
  const next = jar.get(THEME_COOKIE)?.value === "light" ? "dark" : "light";
  jar.set(THEME_COOKIE, next, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 365 * 24 * 60 * 60, secure: process.env.NODE_ENV === "production" });
  refresh();
}
