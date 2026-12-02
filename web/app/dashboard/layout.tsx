import { Logo } from "@/components/brand/logo";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { DashboardNav } from "@/components/dashboard/nav";
import { requireSession } from "@/lib/server/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireSession();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-sidebar-border bg-sidebar px-4 py-5 lg:flex">
        <Logo href="/dashboard" className="px-2" />
        <DashboardNav orientation="vertical" />
        <div className="mt-auto rounded-lg border border-sidebar-border p-3 text-xs text-sidebar-foreground">
          <p className="font-medium text-sidebar-accent-foreground">Paper trading</p>
          <p className="mt-1">Orders hit a real order book. The money isn&apos;t real.</p>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-8">
            <Logo href="/dashboard" className="lg:invisible" />
            <AccountMenu email={email} />
          </div>
          <div className="border-t border-border px-2 py-1 lg:hidden">
            <DashboardNav orientation="horizontal" />
          </div>
        </header>
        <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
