package bots

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/database"
	"github.com/t-011/mini_trading_platform/internal/trading"
)

type Broker interface {
	PlaceOrder(ctx context.Context, in trading.PlaceOrderInput) (trading.OrderResult, error)
	CancelOrder(ctx context.Context, userID uuid.UUID, orderID int64) (database.Order, error)
	OpenOrders(ctx context.Context, userID, stockID uuid.UUID) ([]database.Order, error)
	Position(ctx context.Context, userID, stockID uuid.UUID) (int64, error)
}

type Setup struct {
	Conn       *sql.DB
	DB         *database.Queries
	Broker     Broker
	Symbol     string
	StartPrice int64
}

const (
	botCash   = 1_000_000_000
	botShares = 100_000
)

func Start(ctx context.Context, setup Setup) error {
	stock, err := setup.DB.GetStockBySymbol(ctx, database.GetStockBySymbolParams{
		Symbol:   setup.Symbol,
		Exchange: trading.ExchangeName,
	})
	if err != nil {
		return fmt.Errorf("stock %s: %w", setup.Symbol, err)
	}

	reference, err := setup.DB.GetLatestClose(ctx, stock.ID)
	if errors.Is(err, sql.ErrNoRows) {
		reference = setup.StartPrice
	} else if err != nil {
		return fmt.Errorf("latest price: %w", err)
	}

	seed := Seed{StockID: stock.ID, Cash: botCash, Shares: botShares, Price: reference}
	makerID, err := EnsureAccount(ctx, setup.Conn, setup.DB, botEmail("market-maker", stock.Symbol), seed)
	if err != nil {
		return fmt.Errorf("market maker account: %w", err)
	}
	noiseID, err := EnsureAccount(ctx, setup.Conn, setup.DB, botEmail("noise-trader", stock.Symbol), seed)
	if err != nil {
		return fmt.Errorf("noise trader account: %w", err)
	}

	maker := NewMarketMaker(setup.Broker, makerID, stock.ID, reference, botShares, DefaultMarketMakerConfig)
	noise := NewNoiseTrader(setup.Broker, setup.DB, noiseID, stock.ID, reference, DefaultNoiseTraderConfig)
	go runEvery(ctx, DefaultMarketMakerConfig.Tick, "market maker "+stock.Symbol, maker.Step)
	go runEvery(ctx, DefaultNoiseTraderConfig.Tick, "noise trader "+stock.Symbol, noise.Step)
	return nil
}

func botEmail(role, symbol string) string {
	return fmt.Sprintf("%s-%s@bots.mini-exchange", role, strings.ToLower(symbol))
}

func runEvery(ctx context.Context, interval time.Duration, name string, step func(context.Context) error) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := step(ctx); err != nil {
				log.Printf("bots: %s: %v", name, err)
			}
		}
	}
}
