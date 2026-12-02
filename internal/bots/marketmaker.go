package bots

import (
	"context"
	"errors"
	"fmt"
	"math"
	"math/rand/v2"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/database"
	"github.com/t-011/mini_trading_platform/internal/trading"
)

type MarketMakerConfig struct {
	Tick       time.Duration
	Levels     int
	LevelQty   int64
	HalfSpread int64
	Step       int64
	Skew       float64
	Volatility float64
}

var DefaultMarketMakerConfig = MarketMakerConfig{
	Tick:       time.Second,
	Levels:     3,
	LevelQty:   25,
	HalfSpread: 5,
	Step:       5,
	Skew:       0.01,
	Volatility: 0.0001,
}

type Quote struct {
	Side  string
	Price int64
	Qty   int64
}

type MarketMaker struct {
	broker  Broker
	userID  uuid.UUID
	stockID uuid.UUID
	config  MarketMakerConfig
	fair    float64
	target  int64
	random  *rand.Rand
}

func NewMarketMaker(broker Broker, userID, stockID uuid.UUID, fair, target int64, config MarketMakerConfig) *MarketMaker {
	return &MarketMaker{
		broker:  broker,
		userID:  userID,
		stockID: stockID,
		config:  config,
		fair:    float64(fair),
		target:  target,
		random:  rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())),
	}
}

func (maker *MarketMaker) Step(ctx context.Context) error {
	maker.fair *= math.Exp(maker.config.Volatility * maker.random.NormFloat64())

	position, err := maker.broker.Position(ctx, maker.userID, maker.stockID)
	if err != nil {
		return fmt.Errorf("position: %w", err)
	}
	center := maker.fair - maker.config.Skew*float64(position-maker.target)

	open, err := maker.broker.OpenOrders(ctx, maker.userID, maker.stockID)
	if err != nil {
		return fmt.Errorf("open orders: %w", err)
	}
	stale, missing := Reconcile(open, Ladder(center, maker.config))

	for _, order := range stale {
		_, err := maker.broker.CancelOrder(ctx, maker.userID, order.ID)
		if err != nil && !errors.Is(err, trading.ErrOrderNotOpen) {
			return fmt.Errorf("cancel %d: %w", order.ID, err)
		}
	}
	for _, quote := range missing {
		_, err := maker.broker.PlaceOrder(ctx, trading.PlaceOrderInput{
			UserID:   maker.userID,
			StockID:  maker.stockID,
			Side:     quote.Side,
			Quantity: strconv.FormatInt(quote.Qty, 10),
			Price:    quote.Price,
		})
		if err != nil {
			return fmt.Errorf("quote %s %d@%d: %w", quote.Side, quote.Qty, quote.Price, err)
		}
	}
	return nil
}

func Ladder(center float64, config MarketMakerConfig) []Quote {
	mid := int64(math.Round(center/float64(config.Step))) * config.Step
	quotes := make([]Quote, 0, 2*config.Levels)
	for level := range int64(config.Levels) {
		offset := config.HalfSpread + level*config.Step
		if bid := mid - offset; bid > 0 {
			quotes = append(quotes, Quote{Side: "buy", Price: bid, Qty: config.LevelQty})
		}
		quotes = append(quotes, Quote{Side: "sell", Price: mid + offset, Qty: config.LevelQty})
	}
	return quotes
}

func Reconcile(open []database.Order, desired []Quote) (stale []database.Order, missing []Quote) {
	resting := map[Quote][]database.Order{}
	for _, order := range open {
		key := Quote{Side: order.Side, Price: order.Price, Qty: order.Qty - order.Filled - order.Canceled}
		resting[key] = append(resting[key], order)
	}
	for _, quote := range desired {
		if orders := resting[quote]; len(orders) > 0 {
			resting[quote] = orders[1:]
			continue
		}
		missing = append(missing, quote)
	}
	for _, orders := range resting {
		stale = append(stale, orders...)
	}
	return stale, missing
}
