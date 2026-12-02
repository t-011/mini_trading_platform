const NUMBERS = [
  { value: "14M", label: "orders per second through one book" },
  { value: "42 ns", label: "median time to match an order" },
  { value: "0", label: "locks inside the order book" },
  { value: "1 core", label: "pinned to the engine, busy-spinning" },
];

export function Numbers() {
  return (
    <section aria-label="Engine numbers" className="border-b border-border">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 sm:grid-cols-4">
        {NUMBERS.map(({ value, label }) => (
          <div key={label} className="border-border px-4 py-10 sm:border-l sm:px-6 sm:first:border-l-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="order-first font-mono text-3xl font-semibold tracking-tight sm:text-4xl">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
