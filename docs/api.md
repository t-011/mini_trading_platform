# API

Base URL under Docker Compose: `http://localhost:8099`. Request and response bodies are JSON. Routes marked **auth** need `Authorization: Bearer <token>`, using the `Token` from login. Access tokens expire; get a new one from `/v1/refresh`.

Money is always an integer number of cents. Quantity on orders is a string of whole shares.

## Users

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/v1/users` | `{"Email", "Password"}` | 201, the user. Also opens a paper-cash account with $100,000. |
| PUT | `/v1/users` **auth** | `{"Email", "Password"}` | 200, the updated user |
| POST | `/v1/login` | `{"Email", "Password"}` | 200, the user plus `Token` and `RefreshToken` |
| POST | `/v1/refresh` | none; send `Bearer <RefreshToken>` | 200, `{"Token"}` |
| POST | `/v1/revoke` | none; send `Bearer <RefreshToken>` | 204 |

## Stocks

These routes are public.

| Method | Path | Query | Returns |
|---|---|---|---|
| GET | `/v1/stocks` | `search`, `limit`, `offset` | `{"Stocks": [...]}` |
| GET | `/v1/stocks/{id}` | | `{"Stock": {...}}` |
| GET | `/v1/stocks/{id}/bars` | `interval` (`minute`, `hour`, `day`, `week`, `month`), `from`, `to` (`YYYY-MM-DD`, both inclusive) | `{"Bars": [{"Bucket", "Open", "High", "Low", "Close", "Volume"}]}`, the last 30 days by default |

`limit` defaults to 50 and is clamped between 10 and 100.

Bars come from two places. `MINI`'s bars are built from its fills on our exchange, one bar per minute. Public stocks' bars come from Alpaca, refreshed every minute while `ALPACA_API_KEY_ID` and `ALPACA_API_SECRET_KEY` are set.

## Live prices

`GET /v1/stream?stocks=<id>,<id>` upgrades to a WebSocket. It's public, takes 1 to 50 stock ids, and sends one JSON message per update:

```json
{"Type": "trade", "StockID": "<uuid>", "Trade": {"Price": 10005, "Qty": 3, "Side": "buy", "Time": "..."}}
{"Type": "bar",   "StockID": "<uuid>", "Bar": {"Bucket": "...", "Open": 23010, "High": 23056, "Low": 22999, "Close": 23025, "Volume": 1200}}
```

`trade` is a fill on our exchange. `Side` is the side of the order that took liquidity. `bar` is a new one-minute bar for a public stock. The stream has no history, so load the history from `/bars` first. A client that falls 256 messages behind is disconnected with close code 1013 and should reconnect.

## Orders

All order routes need auth. Only stocks with `Exchange = "MINI_EXCHANGE"` accept orders.

```http
POST /v1/orders
{"StockID": "<uuid>", "Side": "buy", "Quantity": "10", "Price": 10000}
```

`Price` is the limit in cents. The response is 201 with the order and any fills it got right away:

```json
{"Order": {"ID": 1, "Side": "buy", "Price": 10000, "Qty": 10, "Filled": 0, "Canceled": 0, "Status": "open", ...},
 "Trades": []}
```

A buy reserves `Price × Quantity` from cash when you place it. Fills below the limit refund the difference, and a cancel refunds the rest.

| Method | Path | Returns |
|---|---|---|
| GET | `/v1/orders?limit=&offset=` | `{"Orders": [...]}`, newest first |
| DELETE | `/v1/orders/{id}` | `{"Order": {...}}` with `"Status": "canceled"` |

Order status is one of `open`, `filled`, `canceled` or `rejected`.

## Backtests

All backtest routes need auth. A backtest is queued, and a worker from the `backtester` service runs it, usually within a second.

```http
POST /v1/backtests
{"StockID": "<uuid>", "Strategy": {"Kind": "sma_cross", "Fast": 20, "Slow": 50},
 "From": "2025-01-01", "To": "2025-12-31", "Interval": "day", "Cash": 10000000}
```

| Strategy `Kind` | Fields | Holds the stock |
|---|---|---|
| `buy_and_hold` | | from the first bar |
| `sma_cross` | `Fast`, `Slow` (1 ≤ Fast < Slow) | from the bar the fast average crosses above the slow one until it crosses back below |
| `rsi` | `Period` (≥ 2), `Oversold`, `Overbought` (0 < Oversold < Overbought < 100) | from the bar RSI drops below `Oversold` until it rises above `Overbought` |

`Interval` is `minute`, `hour`, `day` (the default) or `week`. `Cash` is in cents and defaults to $100,000. Trades happen at the close of the bar that triggers them, in whole shares, with no fees.

The response is 202 with `{"Backtest": {"ID", "Status": "queued", "Params", "CreatedAt"}}`. Poll it:

| Method | Path | Returns |
|---|---|---|
| GET | `/v1/backtests/{id}` | `{"Backtest": {...}}`. Once `Status` is `done`, it has a `Result`. If it's `failed`, it has an `Error`. |
| GET | `/v1/backtests?limit=&offset=` | `{"Backtests": [...]}`, newest first, without results |

```json
"Result": {
  "Equity": [{"Time": "...", "Value": 10000000}],
  "Fills":  [{"Time": "...", "Side": "buy", "Price": 12000, "Qty": 833}],
  "Stats":  {"Return": 0.124, "MaxDrawdown": 0.081, "Sharpe": 1.3, "Trades": 4, "WinRate": 0.75, "BuyHold": 0.09}
}
```

`Return`, `MaxDrawdown` and `BuyHold` are fractions: 0.124 means 12.4%. `Trades` counts round trips, and a position still open at the end counts as one. `Sharpe` assumes a risk-free rate of zero and is annualized from the bar spacing. `Equity` has at most 1,000 points.

## Trades, portfolio, cash

All need auth.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/v1/trades?limit=&offset=` | | `{"Trades": [...]}`, your fills, newest first |
| GET | `/v1/trades/{id}/notes` | | `{"Notes": [...]}` |
| POST | `/v1/trades/{id}/notes` | `{"Text"}` | 201, `{"Note": {...}}` |
| GET | `/v1/portfolio` | | `{"Cash", "Holdings": [...]}` |
| GET | `/v1/cash` | | `{"Cash"}` |

Each holding has the quantity, the average buy price, the last price, market value, cost basis and unrealized profit. The average cost is a weighted average of all buys, not first-in-first-out lots.

## Errors

Errors return `{"Error": "<message>"}`.

| Status | When |
|---|---|
| 400 | bad body or field: side, quantity, price, interval, empty note, missing email or password, backtest strategy, dates or cash, stream stock ids |
| 401 | missing or invalid token, wrong email or password |
| 404 | stock, order, trade or backtest not found, or it belongs to another user |
| 409 | email already registered; cancelling an order that isn't open |
| 422 | not enough cash or shares; the stock is read-only |
| 503 | the exchange is down |
| 500 | anything else; the server logs it |

JSON field names are the Go struct field names (`ID`, `StockID`, `CreatedAt`). Query parameters are lowercase.
