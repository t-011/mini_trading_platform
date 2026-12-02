import { signOut } from "@/lib/actions/auth";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { SubmitButton } from "@/components/ui/submit-button";

export function AccountMenu({ email }: { email: string }) {
  return (
    <div className="flex items-center gap-1">
      <span className="hidden max-w-48 truncate px-2 text-xs text-muted-foreground sm:inline" title={email}>
        {email}
      </span>
      <ThemeToggle />
      <form action={signOut}>
        <SubmitButton variant="outline" size="sm" pendingLabel="Signing out…">
          Sign out
        </SubmitButton>
      </form>
    </div>
  );
}
