# Architecture

The platform splits like a real market. The Go API is the broker and the C++ engine is the exchange.

| | Broker (Go, `internal/`) | Exchange (C++, `engine/`) |
|---|---|---|
| Knows about | users, cash, positions, order history | one order book per stock |
| Stores data in | Postgres | an append-only log per stock |
| Decides | whether a user can afford an order | which orders trade, and at what price |

The engine never sees a user or a dollar balance. It gets an order id, a side (buy/sell), a price and a quantity, and it answers with fills. Every risk check happens in Go before the order reaches the engine.

## Life of an order

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Go API
    participant P as Postgres
    participant E as Engine
    C->>G: POST /v1/orders
    G->>P: lock account, reserve cash or shares, insert order (open)
    G->>E: Request{NEW} on MINI.in
    E->>E: append to WAL, match
    E->>G: FILL... then ACCEPTED on MINI.out
    G->>P: record fills, trades, refunds
    G->>C: 201 {order, trades}
```

1. Go checks the input and locks the user's account row.
2. A buy reserves `limit × qty` in cash. A sell checks that the user's position, minus shares already in open sells, covers the quantity.
3. Go inserts the order as `open`. Its `BIGSERIAL` id becomes the engine's order id.
4. Go pushes a 32-byte request onto the stock's inbound ring.
5. The engine logs the request, matches it, and pushes zero or more `FILL` events, then one final event: `ACCEPTED` (with the quantity left on the book), `CANCELED` or `REJECTED`.
6. Go writes the fills in one transaction. Each fill creates a trade for both the buyer and the seller. A buy that filled below its limit gets the difference back.

A cancel follows the same path. The engine answers `CANCELED` with the quantity it removed, and Go refunds `limit × removed` for a buy. If the order filled first, the engine answers `REJECTED` and the API returns 409.

## Bots

Bots run in the API process and trade through the same trading service as users. They have to: each ring has exactly one Go producer, so nothing outside the API process can send orders to the engine. Each tradable stock gets two bot users when `BOTS=1`. Their emails are `market-maker-<symbol>@bots.mini-exchange` and `noise-trader-<symbol>@bots.mini-exchange`, and they can't log in.

- **The market maker** keeps a fair value that moves as a random walk. It starts at the last price, or $100.00 if the stock has never traded. Every second it quotes three levels on each side, 25 shares each, around the fair value, snapped to a 5-cent grid. It leans its quotes against its inventory: when it holds more shares than it started with, it quotes lower. It only cancels and replaces quotes that changed, which keeps orders from piling up in Postgres.
- **The noise trader** crosses the spread about once every three seconds, with 1 to 10 shares on a random side, and cancels whatever doesn't fill. Its trades give `MINI` a price history.

## Market data

Every fill updates the stock's one-minute bar in the same transaction that records it (`bars_1min`, open/high/low/close/volume). After the commit, the fill goes out on an in-memory hub. WebSocket clients on `/v1/stream` subscribe to the stocks they want. The hub never blocks the trading path: a subscriber whose buffer is full is dropped.

Public stocks get their bars from Alpaca's REST API (`internal/marketdata/alpaca`), behind a `Source` interface so another provider can replace it. Every minute the feed asks for each public stock's bars since the newest one stored. The first run goes back a year. It upserts what it gets and publishes the newest bar to the hub.

## Backtests

`POST /v1/backtests` only inserts a `queued` row. The `backtester` service runs workers, `NumCPU` of them per process by default (`BACKTEST_WORKERS` overrides it). Each worker claims the oldest queued job with `UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1)`, so any number of workers and replicas can share the queue without coordination. To add capacity, add replicas.

A job loads the stock's bars at its interval, has the strategy turn the closes into a position for each bar (long or flat), and simulates trading whole shares at those closes. It stores the result as JSON on the row. A worker that dies mid-job leaves the row `running`, and the next idle worker re-queues it after 5 minutes.

## Concurrency

On the engine side, each stock runs on its own thread with its own book and its own pair of rings. The book has no locks, because only one thread touches it.

On the Go side, each stock has one writer goroutine and one reader goroutine, so each ring has exactly one producer and one consumer. Go matches each answer to its request by order id: every event carries the id of the order the request was about. Answers to requests this process never sent are dropped. These are left in the ring when the API restarts while the engine keeps running, for example when compose recreates only the `api` container.

HTTP handlers run concurrently. Two things keep them correct:

- A per-user `SELECT ... FOR UPDATE` on the account row serializes one user's orders, so two sells can't both spend the same shares.
- A global mutex serializes writing engine answers to Postgres. That keeps lock order simple between a buyer's and a seller's accounts. It caps throughput at one apply at a time, and a per-stock lock is the upgrade path.

Engine calls use `context.WithoutCancel` with a 5 second timeout. Once an order reaches the engine, Go finishes recording the answer even if the HTTP client disconnects.

## Design choices

**Shared memory instead of TCP or gRPC.** The broker and the exchange run on the same machine, so a ring in shared memory skips the kernel on every message. A push or pop is a few loads and stores.

**C++ for the engine.** The engine controls its memory layout and has no garbage collector pausing the matching thread.

**Reserving cash up front.** The engine can fill an order at any moment after Go sends it. Reserving first means a fill can never overdraw an account.

**Whole shares on our exchange.** The protocol carries quantity in 1e-8 shares to match `NUMERIC(20,8)` in Postgres, but the API accepts whole shares only. Fractional orders need rules for rounding cash, which can wait.

**Rings on a tmpfs volume, not `/dev/shm`.** Under Docker Compose, a restarted engine container gets a fresh `/dev/shm`, and the API would keep reading the old one. A named tmpfs volume stays mounted in both containers, so the API sees the new ring files.
