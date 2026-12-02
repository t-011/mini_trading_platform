import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { buttonClasses } from "@/components/ui/button";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6" aria-label="Main">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
          <a href="#features" className="hidden px-3 text-sm text-muted-foreground hover:text-foreground sm:inline">
            Features
          </a>
          <a href="#flow" className="hidden px-3 text-sm text-muted-foreground hover:text-foreground sm:inline">
            How it works
          </a>
          <ThemeToggle />
          {signedIn ? (
            <Link href="/dashboard" className={buttonClasses("primary", "sm")}>
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className={buttonClasses("ghost", "sm")}>
                Sign in
              </Link>
              <Link href="/signup" className={buttonClasses("primary", "sm")}>
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
