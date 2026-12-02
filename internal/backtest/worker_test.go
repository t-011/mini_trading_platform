package backtest

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"

	"github.com/t-011/mini_trading_platform/internal/database"
)

func openDB(t *testing.T) *sql.DB {
	t.Helper()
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
	return conn
}

func newFixture(t *testing.T, conn *sql.DB, closes []int64, start time.Time) (userID, stockID uuid.UUID) {
	t.Helper()
	email := fmt.Sprintf("backtest-test-%s@example.com", uuid.NewString())
	if err := conn.QueryRow(`INSERT INTO users (email) VALUES ($1) RETURNING id`, email).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	symbol := "BT" + uuid.NewString()[:8]
	err := conn.QueryRow(`INSERT INTO stocks (symbol, name, exchange, asset_type, currency)
		VALUES ($1, 'Backtest Corp', 'TEST', 'stock', 'USD') RETURNING id`, symbol).Scan(&stockID)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := conn.Exec(`DELETE FROM users WHERE id = $1`, userID); err != nil {
			t.Error(err)
		}
		if _, err := conn.Exec(`DELETE FROM stocks WHERE id = $1`, stockID); err != nil {
			t.Error(err)
		}
	})
	for i, close := range closes {
		for minute := range 3 {
			_, err := conn.Exec(`INSERT INTO bars_1min (stock_id, open, high, low, close, volume, timestamp)
				VALUES ($1, $2, $2, $2, $2, 100, $3)`,
				stockID, close, start.AddDate(0, 0, i).Add(time.Duration(14*60+minute)*time.Minute))
			if err != nil {
				t.Fatal(err)
			}
		}
	}
	return userID, stockID
}

func drain(t *testing.T, worker *Worker) {
	t.Helper()
	for {
		worked, err := worker.RunOne(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		if !worked {
			return
		}
	}
}

func TestQueuedBacktestRunsToCompletion(t *testing.T) {
	conn := openDB(t)
	db := database.New(conn)
	ctx := context.Background()
	start := time.Date(2025, 3, 3, 0, 0, 0, 0, time.UTC)
	userID, stockID := newFixture(t, conn, []int64{100, 100, 100, 100, 120, 140, 160, 160, 120, 80, 60, 60}, start)

	service := NewService(db)
	submitted, err := service.Submit(ctx, userID, Params{
		StockID:  stockID,
		Strategy: StrategySpec{Kind: "sma_cross", Fast: 2, Slow: 4},
		From:     "2025-03-03",
		To:       "2025-03-14",
		Cash:     10_000,
	})
	if err != nil {
		t.Fatal(err)
	}
	if submitted.Status != "queued" || submitted.Params.Interval != "day" {
		t.Fatalf("submitted %+v", submitted)
	}

	drain(t, NewWorker(db))

	done, err := service.Get(ctx, userID, submitted.ID)
	if err != nil {
		t.Fatal(err)
	}
	if done.Status != "done" || done.Result == nil || done.FinishedAt == nil {
		t.Fatalf("backtest %+v", done)
	}
	if len(done.Result.Equity) != 12 || len(done.Result.Fills) != 2 {
		t.Fatalf("equity points %d, fills %+v", len(done.Result.Equity), done.Result.Fills)
	}
	if buy := done.Result.Fills[0]; buy.Side != "buy" || buy.Price != 120 || buy.Qty != 83 {
		t.Fatalf("buy %+v", buy)
	}
	if sell := done.Result.Fills[1]; sell.Side != "sell" || sell.Price != 120 || sell.Qty != 83 {
		t.Fatalf("sell %+v", sell)
	}
	if done.Result.Stats.Trades != 1 || done.Result.Stats.WinRate != 0 || done.Result.Stats.Return != 0 {
		t.Fatalf("stats %+v", done.Result.Stats)
	}

	listed, err := service.List(ctx, userID, 10, 0)
	if err != nil || len(listed) != 1 || listed[0].ID != submitted.ID || listed[0].Result != nil {
		t.Fatalf("list %+v %v", listed, err)
	}
	if _, err := service.Get(ctx, uuid.New(), submitted.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's backtest: got %v", err)
	}
}

func TestBacktestWithoutPricesFails(t *testing.T) {
	conn := openDB(t)
	db := database.New(conn)
	ctx := context.Background()
	userID, stockID := newFixture(t, conn, nil, time.Now())

	service := NewService(db)
	submitted, err := service.Submit(ctx, userID, Params{
		StockID:  stockID,
		Strategy: StrategySpec{Kind: "buy_and_hold"},
		From:     "2020-01-01",
		To:       "2020-12-31",
	})
	if err != nil {
		t.Fatal(err)
	}

	drain(t, NewWorker(db))

	failed, err := service.Get(ctx, userID, submitted.ID)
	if err != nil || failed.Status != "failed" || failed.Error != ErrNoPrices.Error() {
		t.Fatalf("backtest %+v %v", failed, err)
	}
}

func TestSubmitRejectsBadParams(t *testing.T) {
	conn := openDB(t)
	service := NewService(database.New(conn))
	ctx := context.Background()
	userID, stockID := newFixture(t, conn, nil, time.Now())
	good := Params{StockID: stockID, Strategy: StrategySpec{Kind: "buy_and_hold"}, From: "2025-01-01", To: "2025-06-30"}

	tests := []struct {
		name   string
		change func(*Params)
		want   error
	}{
		{"strategy", func(p *Params) { p.Strategy.Kind = "" }, ErrBadStrategy},
		{"interval", func(p *Params) { p.Interval = "second" }, ErrBadInterval},
		{"dates reversed", func(p *Params) { p.From, p.To = p.To, p.From }, ErrBadRange},
		{"bad date", func(p *Params) { p.From = "January" }, ErrBadRange},
		{"cash", func(p *Params) { p.Cash = -1 }, ErrBadCash},
		{"stock", func(p *Params) { p.StockID = uuid.New() }, ErrStockNotFound},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			params := good
			test.change(&params)
			if _, err := service.Submit(ctx, userID, params); !errors.Is(err, test.want) {
				t.Fatalf("got %v, want %v", err, test.want)
			}
		})
	}
}
