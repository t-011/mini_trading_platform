package backtest

import (
	"math"
	"time"
)

const maxEquityPoints = 1000

type Bar struct {
	Time  time.Time
	Close int64
}

type Point struct {
	Time  time.Time
	Value int64
}

type Fill struct {
	Time  time.Time
	Side  string
	Price int64
	Qty   int64
}

type Stats struct {
	Return      float64
	MaxDrawdown float64
	Sharpe      float64
	Trades      int
	WinRate     float64
	BuyHold     float64
}

type Result struct {
	Equity []Point
	Fills  []Fill
	Stats  Stats
}

func Simulate(bars []Bar, strategy Strategy, cash int64) Result {
	closes := make([]int64, len(bars))
	for i, bar := range bars {
		closes[i] = bar.Close
	}
	positions := strategy.Positions(closes)

	result := Result{Equity: make([]Point, 0, len(bars)), Fills: []Fill{}}
	startingCash := cash
	var shares, entry int64
	var roundTrips, wins int
	for i, bar := range bars {
		price := bar.Close
		if positions[i] && shares == 0 && cash >= price {
			shares, entry = cash/price, price
			cash -= shares * price
			result.Fills = append(result.Fills, Fill{Time: bar.Time, Side: "buy", Price: price, Qty: shares})
		} else if !positions[i] && shares > 0 {
			cash += shares * price
			result.Fills = append(result.Fills, Fill{Time: bar.Time, Side: "sell", Price: price, Qty: shares})
			roundTrips++
			if price > entry {
				wins++
			}
			shares = 0
		}
		result.Equity = append(result.Equity, Point{Time: bar.Time, Value: cash + shares*price})
	}
	if shares > 0 {
		roundTrips++
		if closes[len(closes)-1] > entry {
			wins++
		}
	}

	result.Stats = stats(result.Equity, startingCash, closes)
	result.Stats.Trades = roundTrips
	if roundTrips > 0 {
		result.Stats.WinRate = float64(wins) / float64(roundTrips)
	}
	result.Equity = thin(result.Equity, maxEquityPoints)
	return result
}

func stats(equity []Point, startingCash int64, closes []int64) Stats {
	final := equity[len(equity)-1].Value
	peak, maxDrawdown := float64(startingCash), 0.0
	returns := make([]float64, 0, len(equity))
	for i, point := range equity {
		value := float64(point.Value)
		peak = max(peak, value)
		maxDrawdown = max(maxDrawdown, 1-value/peak)
		if i > 0 {
			returns = append(returns, value/float64(equity[i-1].Value)-1)
		}
	}
	return Stats{
		Return:      float64(final)/float64(startingCash) - 1,
		MaxDrawdown: maxDrawdown,
		Sharpe:      sharpe(returns, equity[0].Time, equity[len(equity)-1].Time),
		BuyHold:     float64(closes[len(closes)-1])/float64(closes[0]) - 1,
	}
}

func sharpe(returns []float64, from, to time.Time) float64 {
	years := to.Sub(from).Hours() / (24 * 365.25)
	if len(returns) < 2 || years <= 0 {
		return 0
	}
	var mean float64
	for _, r := range returns {
		mean += r / float64(len(returns))
	}
	var variance float64
	for _, r := range returns {
		variance += (r - mean) * (r - mean) / float64(len(returns)-1)
	}
	if variance == 0 {
		return 0
	}
	periodsPerYear := float64(len(returns)) / years
	return mean / math.Sqrt(variance) * math.Sqrt(periodsPerYear)
}

func thin(points []Point, limit int) []Point {
	if len(points) <= limit {
		return points
	}
	step := (len(points) + limit - 2) / (limit - 1)
	thinned := make([]Point, 0, limit)
	for i := 0; i < len(points)-1; i += step {
		thinned = append(thinned, points[i])
	}
	return append(thinned, points[len(points)-1])
}
