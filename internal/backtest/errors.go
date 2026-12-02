package backtest

import "errors"

var (
	ErrBadStrategy   = errors.New("invalid strategy")
	ErrBadInterval   = errors.New("interval must be one of: minute, hour, day, week")
	ErrBadRange      = errors.New("From and To must be YYYY-MM-DD dates, From not after To")
	ErrBadCash       = errors.New("cash must be a positive number of cents")
	ErrStockNotFound = errors.New("stock not found")
	ErrNotFound      = errors.New("backtest not found")
	ErrNoPrices      = errors.New("no prices for that stock in that window")
	ErrTooManyBars   = errors.New("too many bars, pick a wider interval or a shorter window")
)
