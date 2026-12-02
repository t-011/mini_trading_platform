package bots

import (
	"context"
	"database/sql"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"

	"github.com/t-011/mini_trading_platform/internal/database"
	"github.com/t-011/mini_trading_platform/internal/exchange"
	"github.com/t-011/mini_trading_platform/internal/exchange/exchangetest"
	"github.com/t-011/mini_trading_platform/internal/marketdata"
	"github.com/t-011/mini_trading_platform/internal/trading"
)

func TestBotsMakeAMarket(t *testing.T) {
	_ = godotenv.Load("../../.env")
	dbURL := os.Getenv("DB_URL")
	if dbURL == "" {
		t.Skip("DB_URL not set")
	}
	conn, err := sql.Open("postgres", dbURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	ctx := context.Background()
	db := database.New(conn)

	symbol := exchangetest.StartEngine(t, exchange.RingDir)
	client, err := exchange.Dial(symbol)
	if err != nil {
		t.Fatal(err)
	}
	var stockID uuid.UUID
	err = conn.QueryRow(`INSERT INTO stocks (symbol, name, exchange, asset_type, currency)
		VALUES ($1, 'Bot Corp', $2, 'stock', 'USD') RETURNING id`, symbol, trading.ExchangeName).Scan(&stockID)
	if err != nil {
		t.Fatal(err)
	}
	makerEmail, noiseEmail := botEmail("market-maker", symbol), botEmail("noise-trader", symbol)
	t.Cleanup(func() {
		if _, err := conn.Exec(`DELETE FROM users WHERE email IN ($1, $2)`, makerEmail, noiseEmail); err != nil {
			t.Error(err)
		}
		if _, err := conn.Exec(`DELETE FROM stocks WHERE id = $1`, stockID); err != nil {
			t.Error(err)
		}
	})

	tape := marketdata.NewHub()
	prints := tape.Subscribe(stockID)
	broker := trading.New(db, conn, map[string]*exchange.Client{symbol: client}, tape)

	seed := Seed{StockID: stockID, Cash: 1_000_000, Shares: 1_000, Price: 10_000}
	makerID, err := EnsureAccount(ctx, conn, db, makerEmail, seed)
	if err != nil {
		t.Fatal(err)
	}
	if again, err := EnsureAccount(ctx, conn, db, makerEmail, seed); err != nil || again != makerID {
		t.Fatalf("second EnsureAccount: %v %v, want the same user", again, err)
	}
	if position, err := broker.Position(ctx, makerID, stockID); err != nil || position != 1_000 {
		t.Fatalf("seeded position %d %v", position, err)
	}
	noiseID, err := EnsureAccount(ctx, conn, db, noiseEmail, seed)
	if err != nil {
		t.Fatal(err)
	}

	config := MarketMakerConfig{Levels: 3, LevelQty: 5, HalfSpread: 5, Step: 5, Skew: 5}
	maker := NewMarketMaker(broker, makerID, stockID, 10_000, 1_000, config)
	if err := maker.Step(ctx); err != nil {
		t.Fatal(err)
	}
	quotes, err := broker.OpenOrders(ctx, makerID, stockID)
	if err != nil || len(quotes) != 6 {
		t.Fatalf("open quotes %d %v, want 6", len(quotes), err)
	}
	if err := maker.Step(ctx); err != nil {
		t.Fatal(err)
	}
	if requoted, _ := broker.OpenOrders(ctx, makerID, stockID); len(requoted) != 6 || requoted[0].ID != quotes[0].ID {
		t.Fatal("an unchanged fair value replaced the quotes")
	}

	noise := NewNoiseTrader(broker, db, noiseID, stockID, 10_000, NoiseTraderConfig{Probability: 1, MaxQty: 5, Slippage: 0.01})
	if err := noise.Step(ctx); err != nil {
		t.Fatal(err)
	}
	msg := <-prints.C
	if msg.Type != "trade" || (msg.Trade.Price != 9_995 && msg.Trade.Price != 10_005) {
		t.Fatalf("noise trade %+v %+v, want a fill at the maker's touch", msg, msg.Trade)
	}
	if open, _ := broker.OpenOrders(ctx, noiseID, stockID); len(open) != 0 {
		t.Fatalf("noise trader left %d orders resting", len(open))
	}

	position, err := broker.Position(ctx, makerID, stockID)
	if err != nil || position == 1_000 {
		t.Fatalf("maker position %d %v, want it moved by the fill", position, err)
	}
	if err := maker.Step(ctx); err != nil {
		t.Fatal(err)
	}
	skewed, _ := broker.OpenOrders(ctx, makerID, stockID)
	var bestBid int64
	for _, order := range skewed {
		if order.Side == "buy" {
			bestBid = max(bestBid, order.Price)
		}
	}
	if long := position > 1_000; long != (bestBid < 9_995) {
		t.Fatalf("position %d, best bid %d: quotes should lean against the inventory", position, bestBid)
	}
}
