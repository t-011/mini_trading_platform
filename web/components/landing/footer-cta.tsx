import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";

export function FooterCta({ signedIn }: { signedIn: boolean }) {
  return (
    <footer>
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-20 sm:flex-row sm:items-center sm:px-6">
        <h2 className="max-w-lg font-serif text-3xl tracking-tight">The book is open. The bots are quoting.</h2>
        <Link href={signedIn ? "/dashboard" : "/signup"} className={buttonClasses("primary", "lg")}>
          {signedIn ? "Back to the dashboard" : "Create a free account"}
        </Link>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 text-xs text-muted-foreground sm:px-6">
          <Logo />
          <span>Paper money only. Nothing here is financial advice.</span>
        </div>
      </div>
    </footer>
  );
}
