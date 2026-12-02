package marketdata

import (
	"context"
	"database/sql"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"

	"github.com/t-011/mini_trading_platform/internal/database"
)

type fakeSource struct {
	bars  []Bar
	froms []time.Time
}

func (source *fakeSource) Bars(_ context.Context, _ string, from, _ time.Time) ([]Bar, error) {
	source.froms = append(source.froms, from)
	return source.bars, nil
}

func TestFeedStoresBarsAndPublishesTheNewest(t *testing.T) {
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

	stock, err := db.GetStockById(ctx, insertStock(t, conn))
	if err != nil {
		t.Fatal(err)
	}

	minute := time.Now().UTC().Truncate(time.Minute).Add(-10 * time.Minute)
	source := &fakeSource{bars: []Bar{
		{Bucket: minute, Open: 100, High: 110, Low: 90, Close: 105, Volume: 7},
		{Bucket: minute.Add(time.Minute), Open: 105, High: 106, Low: 104, Close: 106, Volume: 3},
	}}
	hub := NewHub()
	sub := hub.Subscribe(stock.ID)
	defer sub.Close()
	feed := NewFeed(source, db, hub, "MINI_EXCHANGE")

	if err := feed.syncStock(ctx, stock); err != nil {
		t.Fatal(err)
	}
	if earliest := time.Now().Add(-feed.Backfill - time.Minute); source.froms[0].Before(earliest) {
		t.Fatalf("first sync asked from %v, want the backfill window", source.froms[0])
	}
	if msg := <-sub.C; msg.Type != "bar" || msg.Bar.Close != 106 {
		t.Fatalf("published %+v", msg)
	}

	source.bars = []Bar{
		{Bucket: minute.Add(time.Minute), Open: 105, High: 108, Low: 104, Close: 107, Volume: 5},
		{Bucket: minute.Add(2 * time.Minute), Open: 107, High: 109, Low: 107, Close: 108, Volume: 2},
	}
	if err := feed.syncStock(ctx, stock); err != nil {
		t.Fatal(err)
	}
	if !source.froms[1].Equal(minute.Add(time.Minute)) {
		t.Fatalf("second sync asked from %v, want the latest stored bar %v", source.froms[1], minute.Add(time.Minute))
	}
	if msg := <-sub.C; msg.Bar.Close != 108 {
		t.Fatalf("published %+v", msg.Bar)
	}

	bars, err := db.GetBarsByInterval(ctx, database.GetBarsByIntervalParams{
		Interval:      "minute",
		StockID:       stock.ID,
		TimestampFrom: minute,
		TimestampTo:   minute.Add(time.Hour),
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(bars) != 3 || bars[1].Close != 107 || bars[1].Volume != 5 || bars[2].Close != 108 {
		t.Fatalf("stored bars %+v", bars)
	}

	if err := feed.syncStock(ctx, stock); err != nil {
		t.Fatal(err)
	}
	select {
	case msg := <-sub.C:
		t.Fatalf("republished a bar it had already sent: %+v", msg.Bar)
	default:
	}
}

func insertStock(t *testing.T, conn *sql.DB) uuid.UUID {
	t.Helper()
	var stockID uuid.UUID
	err := conn.QueryRow(`INSERT INTO stocks (symbol, name, exchange, asset_type, currency)
		VALUES ($1, 'Feed Corp', 'TEST', 'stock', 'USD') RETURNING id`, "FD"+uuid.NewString()[:8]).Scan(&stockID)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := conn.Exec(`DELETE FROM stocks WHERE id = $1`, stockID); err != nil {
			t.Error(err)
		}
	})
	return stockID
}
