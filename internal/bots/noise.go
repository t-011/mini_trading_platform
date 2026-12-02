package bots

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"math/rand/v2"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/trading"
)

type NoiseTraderConfig struct {
	Tick        time.Duration
	Probability float64
	MaxQty      int64
	Slippage    float64
}

var DefaultNoiseTraderConfig = NoiseTraderConfig{
	Tick:        time.Second,
	Probability: 0.3,
	MaxQty:      10,
	Slippage:    0.01,
}

type LastPrices interface {
	GetLatestClose(ctx context.Context, stockID uuid.UUID) (int64, error)
}

type NoiseTrader struct {
	broker   Broker
	prices   LastPrices
	userID   uuid.UUID
	stockID  uuid.UUID
	fallback int64
	config   NoiseTraderConfig
	random   *rand.Rand
}

func NewNoiseTrader(broker Broker, prices LastPrices, userID, stockID uuid.UUID, fallback int64, config NoiseTraderConfig) *NoiseTrader {
	return &NoiseTrader{
		broker:   broker,
		prices:   prices,
		userID:   userID,
		stockID:  stockID,
		fallback: fallback,
		config:   config,
		random:   rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())),
	}
}

func (noise *NoiseTrader) Step(ctx context.Context) error {
	if noise.random.Float64() >= noise.config.Probability {
		return nil
	}
	last, err := noise.prices.GetLatestClose(ctx, noise.stockID)
	if errors.Is(err, sql.ErrNoRows) {
		last = noise.fallback
	} else if err != nil {
		return fmt.Errorf("last price: %w", err)
	}

	side, slippage := "buy", noise.config.Slippage
	if noise.random.IntN(2) == 0 {
		side, slippage = "sell", -slippage
	}
	result, err := noise.broker.PlaceOrder(ctx, trading.PlaceOrderInput{
		UserID:   noise.userID,
		StockID:  noise.stockID,
		Side:     side,
		Quantity: strconv.FormatInt(1+noise.random.Int64N(noise.config.MaxQty), 10),
		Price:    max(1, int64(math.Round(float64(last)*(1+slippage)))),
	})
	if errors.Is(err, trading.ErrInsufficientFunds) || errors.Is(err, trading.ErrInsufficientShares) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("%s: %w", side, err)
	}
	if result.Order.Status != "open" {
		return nil
	}
	_, err = noise.broker.CancelOrder(ctx, noise.userID, result.Order.ID)
	if err != nil && !errors.Is(err, trading.ErrOrderNotOpen) {
		return fmt.Errorf("cancel rest of %d: %w", result.Order.ID, err)
	}
	return nil
}
