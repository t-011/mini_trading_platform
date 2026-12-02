import Link from "next/link";
import { MarketAscii } from "@/components/ascii/market-ascii";
import { LastPrice } from "@/components/live/last-price";
import { LiveStatus } from "@/components/live/live-status";
import { buttonClasses } from "@/components/ui/button";

export type HeroMarket = { stockId: string; closes: number[]; last: number | null } | null;

export function Hero({ market, signedIn }: { market: HeroMarket; signedIn: boolean }) {
  return (
    <section className="relative isolate flex min-h-[min(92dvh,820px)] items-end overflow-hidden border-b border-border">
      <MarketAscii stockId={market?.stockId} history={market?.closes ?? []} className="absolute inset-0 -z-10" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/70 to-background/10" />

      <div className="mx-auto w-full max-w-6xl px-4 pt-32 pb-16 sm:px-6 sm:pb-24">
        {market && (
          <p className="mb-6 inline-flex items-center gap-3 rounded-full border border-border bg-card/80 px-3 py-1 font-mono text-xs shadow-sm backdrop-blur">
            <span className="font-semibold">MINI</span>
            <LastPrice stockId={market.stockId} initial={market.last} />
            <LiveStatus />
          </p>
        )}
        <h1 className="max-w-3xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-7xl">
          An exchange of <span className="text-primary">your own</span>.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Paper-trade against market-making bots on a real C++ matching engine, watch every print stream in live, and
          backtest your strategies on the history.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href={signedIn ? "/dashboard" : "/signup"} className={buttonClasses("primary", "lg")}>
            {signedIn ? "Open dashboard" : "Start with $100,000"}
          </Link>
          <a href="#flow" className={buttonClasses("outline", "lg")}>
            See how it works
          </a>
        </div>
        <p className="mt-10 hidden font-mono text-xs text-muted-foreground sm:block">
          {"// the chart behind this text is MINI, live. move your cursor, click to ripple."}
        </p>
      </div>
    </section>
  );
}
