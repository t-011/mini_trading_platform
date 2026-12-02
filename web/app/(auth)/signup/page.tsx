import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="font-serif text-3xl tracking-tight">Open an account</h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">You start with $100,000 in paper cash.</p>
      <AuthForm mode="signup" />
    </>
  );
}
