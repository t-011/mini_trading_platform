"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { signIn, signUp, type AuthState } from "@/lib/actions/auth";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/validate";

type AuthFormProps = { mode: "login" | "signup"; next?: string };

export function AuthForm({ mode, next }: AuthFormProps) {
  const signingUp = mode === "signup";
  const [state, action] = useActionState<AuthState, FormData>(signingUp ? signUp : signIn, {});

  return (
    <form action={action} className="grid gap-5">
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          required
          maxLength={254}
          autoFocus
        />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        hint={signingUp ? `At least ${PASSWORD_MIN} characters.` : undefined}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={signingUp ? "new-password" : "current-password"}
          required
          minLength={signingUp ? PASSWORD_MIN : 1}
          maxLength={PASSWORD_MAX}
        />
      </Field>
      {signingUp && (
        <Field label="Confirm password" htmlFor="confirm">
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} />
        </Field>
      )}
      <FormMessage error={state.error} />
      <SubmitButton size="lg" pendingLabel={signingUp ? "Creating account…" : "Signing in…"}>
        {signingUp ? "Create account" : "Sign in"}
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        {signingUp ? "Already have an account? " : "New here? "}
        <Link href={signingUp ? "/login" : "/signup"} className="font-medium text-foreground underline-offset-4 hover:underline">
          {signingUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
