package marketdata

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/t-011/mini_trading_platform/internal/database"
)

type Source interface {
	Bars(ctx context.Context, symbol string, from, to time.Time) ([]Bar, error)
}

type Feed struct {
	source      Source
	db          *database.Queries
	hub         *Hub
	ownExchange string
	Poll        time.Duration
	Backfill    time.Duration
}

func NewFeed(source Source, db *database.Queries, hub *Hub, ownExchange string) *Feed {
	return &Feed{
		source:      source,
		db:          db,
		hub:         hub,
		ownExchange: ownExchange,
		Poll:        time.Minute,
		Backfill:    365 * 24 * time.Hour,
	}
}

func (feed *Feed) Run(ctx context.Context) {
	ticker := time.NewTicker(feed.Poll)
	defer ticker.Stop()
	for {
		if err := feed.Sync(ctx); err != nil {
			log.Printf("marketdata: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (feed *Feed) Sync(ctx context.Context) error {
	stocks, err := feed.db.ListStocksNotOnExchange(ctx, feed.ownExchange)
	if err != nil {
		return fmt.Errorf("list stocks: %w", err)
	}
	for _, stock := range stocks {
		if err := feed.syncStock(ctx, stock); err != nil {
			log.Printf("marketdata: %s: %v", stock.Symbol, err)
		}
	}
	return ctx.Err()
}

func (feed *Feed) syncStock(ctx context.Context, stock database.Stock) error {
	latest, err := feed.db.GetLatestBarTime(ctx, stock.ID)
	if err != nil {
		return fmt.Errorf("latest bar: %w", err)
	}
	now := time.Now()
	from := latest
	if earliest := now.Add(-feed.Backfill); from.Before(earliest) {
		from = earliest
	}

	bars, err := feed.source.Bars(ctx, stock.Symbol, from, now)
	if err != nil {
		return fmt.Errorf("fetch bars: %w", err)
	}
	if len(bars) == 0 {
		return nil
	}
	if err := feed.db.UpsertBars(ctx, upsertParams(stock, bars)); err != nil {
		return fmt.Errorf("store bars: %w", err)
	}
	if newest := bars[len(bars)-1]; newest.Bucket.After(latest) {
		feed.hub.Publish(BarMessage(stock.ID, newest))
	}
	return nil
}

func upsertParams(stock database.Stock, bars []Bar) database.UpsertBarsParams {
	params := database.UpsertBarsParams{StockID: stock.ID}
	for _, bar := range bars {
		params.Opens = append(params.Opens, bar.Open)
		params.Highs = append(params.Highs, bar.High)
		params.Lows = append(params.Lows, bar.Low)
		params.Closes = append(params.Closes, bar.Close)
		params.Volumes = append(params.Volumes, bar.Volume)
		params.Timestamps = append(params.Timestamps, bar.Bucket)
	}
	return params
}
