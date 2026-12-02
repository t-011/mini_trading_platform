import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Alike_Angular, Arimo, JetBrains_Mono } from "next/font/google";
import { THEME_COOKIE } from "@/lib/session";
import { cn } from "@/lib/cn";
import "./globals.css";

const arimo = Arimo({ subsets: ["latin"], variable: "--font-arimo", display: "swap" });
const alikeAngular = Alike_Angular({ subsets: ["latin"], weight: "400", variable: "--font-alike-angular", display: "swap" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "mini/exchange", template: "%s · mini/exchange" },
  description: "Paper-trade on a real matching engine: a C++ order book, live market data and strategy backtests.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfc" },
    { media: "(prefers-color-scheme: dark)", color: "#121218" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get(THEME_COOKIE)?.value === "light" ? "light" : "dark";
  return (
    <html lang="en" className={cn(arimo.variable, alikeAngular.variable, jetbrainsMono.variable, theme)}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
