"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/dashboard", label: "Overview", glyph: "◧" },
  { href: "/dashboard/trade", label: "Trade MINI", glyph: "⇅" },
  { href: "/dashboard/markets", label: "Markets", glyph: "▤" },
  { href: "/dashboard/orders", label: "Orders", glyph: "≡" },
  { href: "/dashboard/backtests", label: "Backtests", glyph: "∿" },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  if (href === "/dashboard/trade") return pathname === href;
  return pathname.startsWith(href) || (href === "/dashboard/markets" && pathname.startsWith("/dashboard/stocks"));
}

export function DashboardNav({ orientation }: { orientation: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard">
      <ul className={cn("flex gap-1", orientation === "vertical" ? "flex-col" : "overflow-x-auto")}>
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <span aria-hidden="true" className={cn("w-4 text-center font-mono", active && "text-sidebar-primary")}>
                  {item.glyph}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
