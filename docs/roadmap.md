# Roadmap

The project is a work in progress. This page lists what's done, what's next, and the shortcuts that need fixing.

## Done

- Price-time order book in C++, one thread per stock
- Lock-free shared-memory rings between Go and the engine
- Orders through the API, with cash and shares reserved up front
- Write-ahead log, with the books rebuilt on restart
- Docker Compose stack with the engine pinned to its own core
- Users, JWT auth, stocks, price bars, trade history, notes, portfolio
- Market-maker and noise-trader bots on `MINI`
- Live prices over a WebSocket, with one-minute bars for `MINI` built from its fills
- Prices for the public stocks from Alpaca
- Backtests on queued workers: buy and hold, moving-average cross, RSI
- Web app: landing page, sign in and up, trading dashboard, live charts and tape, backtests

## Next

1. **Book and quote endpoints.** The engine doesn't publish its book yet, so the stream has trades but no bid and ask.

## Later

- **More stocks**, each on its own thread and core (`pthread_setaffinity_np`).
- **Autoscaling backtest workers.** The queue depth (`status = 'queued'`) is the signal. Today you scale by hand with `docker compose up --scale backtester=N`.
- **Live public prices** from Alpaca's WebSocket instead of polling bars every minute.

## Known shortcuts

Recovery (details in [recovery.md](recovery.md)):

- The WAL grows forever. Add book snapshots.
- Events can be lost between the engine and Postgres. Add an event journal that Go can re-read by `seq`.
- An order that never reached the engine stays open with its cash held. Add reconciliation on startup.

Bots and market data:

- Bots run inside the API process, because each ring has exactly one Go producer. They place orders through the same trading service as users.
- Bots get their starting shares from a seed `buy` trade when their account is created. Nobody sold those shares.
- The market maker's fair value is a random walk, so `MINI`'s price is simulated.
- Answers to different orders can reach Postgres in a different order than the engine matched them, so a bar's close can be off by one trade within its minute.
- The price feed makes one request per public stock per minute. With many stocks it will hit Alpaca's rate limit. Batch symbols per request.
- A backtest whose worker dies is re-queued after 5 minutes. A job that crashes every worker is re-queued forever.

Broker:

- A restarted engine makes the API exit and restart. Re-dial in place instead.
- One mutex applies all engine answers. Use one per stock if throughput matters.
- Holding values use floating-point math, and the average cost is a weighted average rather than first-in-first-out lots.
- The portfolio reads cash and holdings in two queries, not one snapshot.

API:

- No rate limiting or request body size limit. Sign-in has no brute-force protection.
- Passwords need 8+ characters only in the web app. The API accepts any non-empty password.
