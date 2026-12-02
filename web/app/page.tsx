import { Hero, type HeroMarket } from "@/components/landing/hero";
import { Numbers } from "@/components/landing/numbers";
import { Features } from "@/components/landing/features";
import { OrderFlow } from "@/components/landing/order-flow";
import { FooterCta } from "@/components/landing/footer-cta";
import { SiteHeader } from "@/components/landing/site-header";
import { getSession } from "@/lib/server/session";
import { findTradableStock, getBars } from "@/lib/server/stocks";
import { isoDate } from "@/lib/format";

const HISTORY_POINTS = 240;

async function loadHeroMarket(): Promise<HeroMarket> {
  try {
    const stock = await findTradableStock();
    if (!stock) return null;
    const now = new Date();
    const bars = await getBars(stock.ID, "minute", isoDate(new Date(now.getTime() - 86_400_000)), isoDate(now));
    return { stockId: stock.ID, closes: bars.slice(-HISTORY_POINTS).map((bar) => bar.Close), last: bars.at(-1)?.Close ?? null };
  } catch {
    return null;
  }
}

export default async function LandingPage() {
  const [session, market] = await Promise.all([getSession(), loadHeroMarket()]);
  const signedIn = session !== null;
  return (
    <>
      <SiteHeader signedIn={signedIn} />
      <main>
        <Hero market={market} signedIn={signedIn} />
        <Numbers />
        <Features />
        <OrderFlow />
      </main>
      <FooterCta signedIn={signedIn} />
    </>
  );
}
