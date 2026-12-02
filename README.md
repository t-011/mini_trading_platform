# mini_trading_platform

[![CI](https://github.com/t-011/mini_trading_platform/actions/workflows/ci.yml/badge.svg)](https://github.com/t-011/mini_trading_platform/actions/workflows/ci.yml)

A small stock trading platform with its own exchange. A Go API acts as the broker: it handles accounts, cash, risk checks and Postgres. A C++ matching engine acts as the exchange. The two talk over lock-free ring buffers in shared memory.

![Demo: sign up, trade MINI against the market-maker bots, cancel a resting order, view a public stock and run a backtest](docs/media/demo.gif)

A one-minute tour of the web app, recorded against the real stack: no mocks. There's also an [MP4 version](docs/media/demo.mp4).

```mermaid
flowchart LR
    client[HTTP client] -->|REST + JWT| api[Go API<br/>the broker]
    api <-->|SQL| pg[(Postgres)]
    api -->|orders| inring[[MINI.in ring]]
    inring --> engine[C++ engine<br/>the exchange]
    engine --> outring[[MINI.out ring]]
    outring -->|fills, acks| api
    engine -->|append| wal[(MINI.wal)]
    alpaca[Alpaca] -->|1-min bars| api
    api -->|WebSocket| client
    workers[Backtest workers] <-->|job queue| pg
```

Only stocks listed on our exchange can be traded. Right now that's one stock, `MINI`. Other stocks in the database are read-only, for prices and charts.

## Numbers

The order book alone handles about 14M operations per second on an Apple M5 (about 5M inside Docker), with a p50 latency of 42 ns and a p99 of about 250 ns. The benchmark runs 1M random limit orders and cancels around a price of 100. See [docs/engine.md](docs/engine.md#benchmark) for how it's measured and what it leaves out.

## Run it

You need Docker with at least 3 CPUs, because the engine is pinned to core 2.

```sh
cp .env.example .env     # set JWT_SECRET
docker compose up --build
```

The API is on http://localhost:8099. A short walkthrough:

```sh
API=http://localhost:8099

curl -s -X POST $API/v1/users -d '{"Email":"a@example.com","Password":"pw"}'
TOKEN=$(curl -s -X POST $API/v1/login -d '{"Email":"a@example.com","Password":"pw"}' | jq -r .Token)

MINI=$(curl -s "$API/v1/stocks?search=MINI" | jq -r '.Stocks[0].ID')

# Buy 10 MINI at a $100.00 limit. It rests on the book unless a bot is selling at or below that.
curl -s -X POST $API/v1/orders -H "Authorization: Bearer $TOKEN" \
  -d "{\"StockID\":\"$MINI\",\"Side\":\"buy\",\"Quantity\":\"10\",\"Price\":10000}"

curl -s $API/v1/cash -H "Authorization: Bearer $TOKEN"                  # 9900000: $1,000 of the $100,000 is reserved
curl -s -X DELETE $API/v1/orders/1 -H "Authorization: Bearer $TOKEN"    # cancel, refunds the reservation
```

Market-maker bots quote both sides of `MINI` around a moving price, and a noise-trader bot takes their quotes now and then, so the stock trades on its own. Watch the trades live with any WebSocket client on `ws://localhost:8099/v1/stream?stocks=$MINI`, and run a strategy on the history:

```sh
curl -s -X POST $API/v1/backtests -H "Authorization: Bearer $TOKEN" \
  -d "{\"StockID\":\"$MINI\",\"Strategy\":{\"Kind\":\"sma_cross\",\"Fast\":5,\"Slow\":20},\"From\":\"$(date -u +%F)\",\"To\":\"$(date -u +%F)\",\"Interval\":\"minute\"}"
```

Prices for the public stocks (AAPL, MSFT, NVDA, AMZN, GOOGL, SPY) need free Alpaca keys in `.env`: `ALPACA_API_KEY_ID` and `ALPACA_API_SECRET_KEY`. On the first start the API loads a year of one-minute bars, then refreshes them every minute.

The web app lives in [web/](web/README.md): `cd web && npm install && npm run dev`, then open http://localhost:3000.

`docker compose down -v` wipes the database and the engine's logs. Wipe both together, because order ids come from Postgres and the engine replays its log on startup.

## Tests

```sh
cd engine && c++ -std=c++17 -g -fsanitize=address,undefined matching_engine_test.cpp -o me.test && ./me.test
cd engine && c++ -std=c++17 -O2 -DNDEBUG matching_engine.cpp -o me && ./me --bench
go test -race ./internal/...          # the trading tests skip unless DB_URL is set
```

## Layout

```
engine/              C++ matching engine, ring buffer, wire protocol, WAL
internal/exchange/   Go side of the rings: Dial, Submit, Cancel
internal/trading/    orders, reservations, fills, portfolio
internal/api/        HTTP handlers and routes
internal/users/      signup, login, refresh tokens
internal/market/     stocks and price bars (read-only)
internal/marketdata/ live price hub and the Alpaca price feed
internal/bots/       market-maker and noise-trader bots on our exchange
internal/backtest/   strategies, the simulator, the job queue and its workers
cmd/backtester/      the backtest worker process
web/                 Next.js web app: landing page, auth, trading dashboard
sql/schema/          goose migrations
sql/queries/         sqlc queries (generated code in internal/database/)
```

## Docs

- [Architecture](docs/architecture.md): broker vs exchange, the life of an order
- [Engine](docs/engine.md): order book, ring buffer, protocol, pinning
- [Recovery](docs/recovery.md): write-ahead log, restarts, known gaps
- [API](docs/api.md): endpoints and errors
- [Roadmap](docs/roadmap.md): what's planned
