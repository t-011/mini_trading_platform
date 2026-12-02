const DIAGRAM = String.raw`
  you ──POST /v1/orders──▶ ┌──────────────┐  reserve cash   ┌────────────┐
                           │  Go broker   │ ──────────────▶ │  Postgres  │
                           └──────┬───────┘                 └────────────┘
                                  │ 32-byte request
                                  ▼
                         ╔═══ MINI.in ring ═══╗   lock-free, shared memory
                                  │
                                  ▼
                           ┌──────────────┐  append  ┌────────────┐
                           │  C++ engine  │ ───────▶ │  MINI.wal  │
                           └──────┬───────┘          └────────────┘
                                  │ fills, acks
                                  ▼
                         ╔═══ MINI.out ring ══╗ ──▶ fills in Postgres ──▶ WebSocket
`;

const STEPS = [
  "The broker checks your cash or shares and reserves them before anything else happens.",
  "The order crosses to the engine as a fixed-size binary message over a ring buffer in shared memory.",
  "The engine journals it, matches it by price then time, and answers with fills.",
  "The broker records the fills and the print goes out live to everyone watching.",
];

export function OrderFlow() {
  return (
    <section id="flow" className="scroll-mt-16 border-y border-border bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="font-mono text-xs text-primary">how it works</p>
          <h2 className="mt-2 font-serif text-4xl tracking-tight">The life of an order.</h2>
          <ol className="mt-8 grid gap-5">
            {STEPS.map((step, index) => (
              <li key={step} className="grid grid-cols-[auto_1fr] gap-4 text-sm leading-relaxed text-muted-foreground">
                <span className="font-mono text-foreground">{String(index + 1).padStart(2, "0")}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
        <figure className="overflow-x-auto rounded-xl border border-border bg-card p-6 shadow-sm">
          <pre className="font-mono text-[11px] leading-relaxed text-muted-foreground sm:text-xs">{DIAGRAM}</pre>
          <figcaption className="sr-only">
            Diagram: the broker reserves funds in Postgres, sends the order over a shared-memory ring to the C++ engine,
            which logs and matches it, then returns fills that are stored and streamed out.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
