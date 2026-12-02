import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { WaveAscii } from "@/components/ascii/wave-ascii";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <header className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
      <aside className="relative hidden overflow-hidden border-l border-border bg-card lg:block">
        <WaveAscii className="absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-card via-card/80 to-transparent p-10 pt-32">
          <p className="max-w-sm font-serif text-3xl leading-tight tracking-tight">
            Every order you place crosses a real order book.
          </p>
          <p className="mt-3 font-mono text-xs text-muted-foreground">price-time priority · journaled · streamed live</p>
        </div>
      </aside>
    </div>
  );
}
