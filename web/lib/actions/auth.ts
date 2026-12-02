"use server";

import { redirect } from "next/navigation";
import { callGo } from "@/lib/go";
import { endSession, startSession } from "@/lib/server/session";
import { safeNextPath } from "@/lib/session";
import { PASSWORD_MAX, PASSWORD_MIN, field, isEmail } from "@/lib/validate";
import { userMessage } from "@/lib/actions/errors";

export type AuthState = { error?: string; email?: string };

function credentials(form: FormData) {
  const password = form.get("password");
  return { email: field(form, "email"), password: typeof password === "string" ? password : "" };
}

export async function signIn(_previous: AuthState, form: FormData): Promise<AuthState> {
  const { email, password } = credentials(form);
  if (!isEmail(email) || !password || password.length > PASSWORD_MAX) {
    return { error: "Enter a valid email and password.", email };
  }
  try {
    await startSession(email, password);
  } catch (error) {
    return { error: userMessage(error, { 401: "Wrong email or password." }), email };
  }
  redirect(safeNextPath(form.get("next")));
}

export async function signUp(_previous: AuthState, form: FormData): Promise<AuthState> {
  const { email, password } = credentials(form);
  if (!isEmail(email)) return { error: "Enter a valid email address.", email };
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return { error: `Use a password of ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`, email };
  }
  if (password !== form.get("confirm")) return { error: "The passwords don't match.", email };
  try {
    await callGo("/v1/users", { method: "POST", body: { Email: email, Password: password } });
    await startSession(email, password);
  } catch (error) {
    return { error: userMessage(error, { 409: "That email is already registered." }), email };
  }
  redirect("/dashboard");
}

export async function signOut() {
  await endSession();
  redirect("/");
}
