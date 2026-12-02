package backtest

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/t-011/mini_trading_platform/internal/database"
)

const maxBars = 200_000

type Worker struct {
	db         *database.Queries
	Poll       time.Duration
	Timeout    time.Duration
	StaleAfter time.Duration
}

func NewWorker(db *database.Queries) *Worker {
	return &Worker{db: db, Poll: 500 * time.Millisecond, Timeout: time.Minute, StaleAfter: 5 * time.Minute}
}

func (worker *Worker) Run(ctx context.Context) {
	for ctx.Err() == nil {
		worked, err := worker.RunOne(ctx)
		if err != nil {
			log.Printf("backtest worker: %v", err)
		}
		if worked {
			continue
		}
		select {
		case <-ctx.Done():
		case <-time.After(worker.Poll):
		}
	}
}

func (worker *Worker) RunOne(ctx context.Context) (bool, error) {
	job, err := worker.db.ClaimBacktest(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		_, err := worker.db.RequeueStaleBacktests(ctx, time.Now().Add(-worker.StaleAfter))
		return false, err
	}
	if err != nil {
		return false, fmt.Errorf("claim: %w", err)
	}

	jobCtx, cancel := context.WithTimeout(ctx, worker.Timeout)
	defer cancel()
	result, err := worker.run(jobCtx, job)
	if err != nil {
		if err := worker.db.FailBacktest(ctx, database.FailBacktestParams{ID: job.ID, Error: err.Error()}); err != nil {
			return true, fmt.Errorf("fail %s: %w", job.ID, err)
		}
		return true, nil
	}
	encoded, err := json.Marshal(result)
	if err != nil {
		return true, fmt.Errorf("encode result of %s: %w", job.ID, err)
	}
	if err := worker.db.FinishBacktest(ctx, database.FinishBacktestParams{ID: job.ID, Result: encoded}); err != nil {
		return true, fmt.Errorf("finish %s: %w", job.ID, err)
	}
	return true, nil
}

func (worker *Worker) run(ctx context.Context, job database.Backtest) (Result, error) {
	var params Params
	if err := json.Unmarshal(job.Params, &params); err != nil {
		return Result{}, fmt.Errorf("decode params: %w", err)
	}
	strategy, err := params.Strategy.Strategy()
	if err != nil {
		return Result{}, err
	}
	from, to, err := params.window()
	if err != nil {
		return Result{}, err
	}

	rows, err := worker.db.GetBarsByInterval(ctx, database.GetBarsByIntervalParams{
		Interval:      params.Interval,
		StockID:       params.StockID,
		TimestampFrom: from,
		TimestampTo:   to,
	})
	if err != nil {
		return Result{}, fmt.Errorf("load prices: %w", err)
	}
	if len(rows) == 0 {
		return Result{}, ErrNoPrices
	}
	if len(rows) > maxBars {
		return Result{}, ErrTooManyBars
	}
	bars := make([]Bar, len(rows))
	for i, row := range rows {
		bars[i] = Bar{Time: row.Bucket, Close: row.Close}
	}
	return Simulate(bars, strategy, params.Cash), nil
}
