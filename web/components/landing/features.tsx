const FEATURES = [
  {
    tag: "engine/",
    title: "A real matching engine",
    body: "Price-time priority order books in C++, one thread per stock, fed through lock-free shared-memory rings and journaled to a write-ahead log.",
  },
  {
    tag: "broker/",
    title: "A broker that keeps score",
    body: "Cash and shares are reserved before an order reaches the book, so a fill can never overdraw you. Every fill lands in Postgres in one transaction.",
  },
  {
    tag: "stream/",
    title: "Live market data",
    body: "Every print on our exchange streams out over a WebSocket the moment it commits. Public stocks get one-minute bars from a market-data provider.",
  },
  {
    tag: "backtest/",
    title: "Backtests on a job queue",
    body: "Test a moving-average cross or RSI on any stock's history. Jobs queue in Postgres and any number of workers pull from it.",
  },
];

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-24 sm:px-6">
      <p className="font-mono text-xs text-primary">features</p>
      <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">Small, but built like the real thing.</h2>
      <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <article key={feature.tag} className="bg-card p-8">
            <p className="font-mono text-xs text-muted-foreground">{feature.tag}</p>
            <h3 className="mt-3 text-lg font-semibold">{feature.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
