import { toggleTheme } from "@/lib/actions/theme";
import { cn } from "@/lib/cn";

export function ThemeToggle({ className }: { className?: string }) {
  return (
    <form action={toggleTheme}>
      <button
        type="submit"
        aria-label="Switch between light and dark theme"
        className={cn(
          "grid size-9 place-items-center rounded-md font-mono text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          className,
        )}
      >
        <span className="dark:hidden" aria-hidden="true">
          ☾
        </span>
        <span className="hidden dark:inline" aria-hidden="true">
          ☀
        </span>
      </button>
    </form>
  );
}
