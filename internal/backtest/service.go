package backtest

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/database"
)

const (
	dateLayout      = "2006-01-02"
	defaultInterval = "day"
	defaultCash     = 10_000_000
)

var validInterval = map[string]bool{"minute": true, "hour": true, "day": true, "week": true}

type Params struct {
	StockID  uuid.UUID
	Strategy StrategySpec
	From     string
	To       string
	Interval string
	Cash     int64
}

type Backtest struct {
	ID         uuid.UUID
	Status     string
	Params     Params
	Result     *Result `json:",omitempty"`
	Error      string  `json:",omitempty"`
	CreatedAt  time.Time
	FinishedAt *time.Time `json:",omitempty"`
}

type Service struct {
	db *database.Queries
}

func NewService(db *database.Queries) *Service {
	return &Service{db: db}
}

func (s *Service) Submit(ctx context.Context, userID uuid.UUID, params Params) (Backtest, error) {
	params, err := params.normalized()
	if err != nil {
		return Backtest{}, err
	}
	if _, err := s.db.GetStockById(ctx, params.StockID); errors.Is(err, sql.ErrNoRows) {
		return Backtest{}, ErrStockNotFound
	} else if err != nil {
		return Backtest{}, fmt.Errorf("get stock: %w", err)
	}

	encoded, err := json.Marshal(params)
	if err != nil {
		return Backtest{}, fmt.Errorf("encode params: %w", err)
	}
	row, err := s.db.CreateBacktest(ctx, database.CreateBacktestParams{
		UserID:  userID,
		StockID: params.StockID,
		Params:  encoded,
	})
	if err != nil {
		return Backtest{}, fmt.Errorf("create backtest: %w", err)
	}
	return fromRow(row)
}

func (s *Service) Get(ctx context.Context, userID, id uuid.UUID) (Backtest, error) {
	row, err := s.db.GetBacktest(ctx, database.GetBacktestParams{ID: id, UserID: userID})
	if errors.Is(err, sql.ErrNoRows) {
		return Backtest{}, ErrNotFound
	}
	if err != nil {
		return Backtest{}, fmt.Errorf("get backtest: %w", err)
	}
	return fromRow(row)
}

func (s *Service) List(ctx context.Context, userID uuid.UUID, limit, offset int32) ([]Backtest, error) {
	rows, err := s.db.ListBacktestsByUser(ctx, database.ListBacktestsByUserParams{UserID: userID, Limit: limit, Offset: offset})
	if err != nil {
		return nil, fmt.Errorf("list backtests: %w", err)
	}
	backtests := make([]Backtest, 0, len(rows))
	for _, row := range rows {
		backtest, err := fromRow(row)
		if err != nil {
			return nil, err
		}
		backtest.Result = nil
		backtests = append(backtests, backtest)
	}
	return backtests, nil
}

func (params Params) normalized() (Params, error) {
	if _, err := params.Strategy.Strategy(); err != nil {
		return Params{}, err
	}
	if params.Interval == "" {
		params.Interval = defaultInterval
	}
	if !validInterval[params.Interval] {
		return Params{}, ErrBadInterval
	}
	if params.Cash == 0 {
		params.Cash = defaultCash
	}
	if params.Cash < 0 {
		return Params{}, ErrBadCash
	}
	if _, _, err := params.window(); err != nil {
		return Params{}, err
	}
	return params, nil
}

func (params Params) window() (from, to time.Time, err error) {
	from, fromErr := time.Parse(dateLayout, params.From)
	to, toErr := time.Parse(dateLayout, params.To)
	if fromErr != nil || toErr != nil || to.Before(from) {
		return time.Time{}, time.Time{}, ErrBadRange
	}
	return from, to.AddDate(0, 0, 1), nil
}

func fromRow(row database.Backtest) (Backtest, error) {
	backtest := Backtest{ID: row.ID, Status: row.Status, Error: row.Error, CreatedAt: row.CreatedAt}
	if row.FinishedAt.Valid {
		backtest.FinishedAt = &row.FinishedAt.Time
	}
	if err := json.Unmarshal(row.Params, &backtest.Params); err != nil {
		return Backtest{}, fmt.Errorf("decode params of %s: %w", row.ID, err)
	}
	if err := json.Unmarshal(row.Result, &backtest.Result); err != nil {
		return Backtest{}, fmt.Errorf("decode result of %s: %w", row.ID, err)
	}
	return backtest, nil
}
