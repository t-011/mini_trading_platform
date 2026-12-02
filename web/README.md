# Web app

Next.js 16 (App Router) + React 19 + Tailwind CSS 4. The landing page, sign in and sign up, and a dashboard for trading, markets, orders and backtests.

```sh
docker compose up --build    # the Go API on :8099, from the repo root
cd web
cp .env.example .env.local
npm install
npm run dev                  # http://localhost:3000
```

| Variable | Default | Used by |
|---|---|---|
| `API_URL` | `http://localhost:8099` | the Next server, to call the Go API |
| `NEXT_PUBLIC_STREAM_URL` | `ws://localhost:8099/v1/stream` | the browser, for live prices (and the CSP `connect-src`) |

## How it talks to the API

The browser never calls the Go API and never sees a token. All authenticated traffic goes through the Next server:

- **Reads** happen in Server Components (`lib/server/*`), which add the user's access token from a cookie.
- **Writes** (sign in, sign up, sign out, orders, cancels, backtests) are Server Actions in `lib/actions/*`. They validate their input on the server before calling the API.
- **Live prices** are the one exception. `/v1/stream` is public, so the browser opens one shared WebSocket to it (`lib/live/stream.ts`), and every live widget subscribes through it.

## Security

- **httpOnly cookies.** The access and refresh tokens live in httpOnly, `SameSite=Lax` cookies, and in production they're `Secure` with the `__Host-` prefix. Page scripts can't read them.
- **Refresh in the proxy.** `proxy.ts` swaps an expired access token for a new one using the refresh token before the dashboard renders. It also sends signed-out visitors to `/login?next=…`, and `next` must be a local path.
- **Sign out revokes.** Signing out revokes the refresh token in the API, then clears the cookies.
- **CSRF.** Server Actions accept only same-origin POSTs, because Next.js checks `Origin` against `Host`.
- **CSP.** Every request gets a strict Content Security Policy with a fresh nonce. Scripts run only with that nonce. `connect-src` allows only this origin and the stream. Framing is denied, and `next.config.ts` sets HSTS, nosniff and a referrer policy. In development, styles are allowed inline, because hot reload injects `<style>` tags without a nonce.
- **The API decides.** Every input is checked again in the Server Action, but the Go API still enforces ownership, balances and validation.

## Layout

```
app/                 routes: landing, (auth)/login + signup, dashboard/*
proxy.ts             CSP nonce, token refresh, dashboard guard
lib/server/          server-only API reads and the session
lib/actions/         Server Actions (all writes)
lib/live/            the shared WebSocket, live hooks, theme colors for canvases
components/ui/       buttons, fields, cards, tables, badges, stats
components/ascii/    the canvas ASCII renderer and its scenes
components/charts/   price and equity charts (lightweight-charts)
components/…         landing, auth, dashboard, trading, backtests, live widgets
```

The interactive ASCII art is one canvas renderer (`components/ascii/ascii-canvas.tsx`) that draws any `Scene`: a function from a grid cell and a time to an intensity. The landing page's scene is MINI's real price history, extended live by the stream. It runs at up to 30 fps with one `fillText` per row per color band, pauses when it's off screen or the tab is hidden, and draws a single still frame when the user prefers reduced motion.
