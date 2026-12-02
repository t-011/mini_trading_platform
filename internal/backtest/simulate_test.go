package backtest

import (
	"math"
	"testing"
	"time"
)

type fixed []bool

func (positions fixed) Positions([]int64) []bool { return positions }

func dailyBars(closes ...int64) []Bar {
	start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	bars := make([]Bar, len(closes))
	for i, close := range closes {
		bars[i] = Bar{Time: start.AddDate(0, 0, i), Close: close}
	}
	return bars
}

func near(a, b float64) bool { return math.Abs(a-b) < 1e-9 }

func TestSimulateTradesWholeSharesAtTheClose(t *testing.T) {
	bars := dailyBars(100, 110, 120, 90, 100)
	result := Simulate(bars, fixed{true, true, false, true, false}, 1_050)

	wantFills := []Fill{
		{Time: bars[0].Time, Side: "buy", Price: 100, Qty: 10},
		{Time: bars[2].Time, Side: "sell", Price: 120, Qty: 10},
		{Time: bars[3].Time, Side: "buy", Price: 90, Qty: 13},
		{Time: bars[4].Time, Side: "sell", Price: 100, Qty: 13},
	}
	if len(result.Fills) != len(wantFills) {
		t.Fatalf("fills %+v", result.Fills)
	}
	for i, fill := range result.Fills {
		if fill != wantFills[i] {
			t.Fatalf("fill %d: got %+v, want %+v", i, fill, wantFills[i])
		}
	}

	wantEquity := []int64{1_050, 1_150, 1_250, 1_250, 1_380}
	for i, point := range result.Equity {
		if point.Value != wantEquity[i] {
			t.Fatalf("equity %d: got %d, want %d", i, point.Value, wantEquity[i])
		}
	}

	stats := result.Stats
	if !near(stats.Return, 1_380.0/1_050-1) || !near(stats.BuyHold, 0) {
		t.Fatalf("returns %+v", stats)
	}
	if stats.Trades != 2 || stats.WinRate != 1 || stats.MaxDrawdown != 0 {
		t.Fatalf("stats %+v", stats)
	}
}

func TestSimulateCountsAnOpenPositionAsARoundTrip(t *testing.T) {
	result := Simulate(dailyBars(100, 80, 70), fixed{true, true, true}, 1_000)
	stats := result.Stats
	if stats.Trades != 1 || stats.WinRate != 0 {
		t.Fatalf("stats %+v", stats)
	}
	if !near(stats.MaxDrawdown, 0.3) || !near(stats.Return, -0.3) {
		t.Fatalf("drawdown %v return %v, want 0.3 and -0.3", stats.MaxDrawdown, stats.Return)
	}
}

func TestSimulateSkipsABuyItCantAfford(t *testing.T) {
	result := Simulate(dailyBars(500, 600), fixed{true, true}, 100)
	if len(result.Fills) != 0 || result.Stats.Trades != 0 || result.Stats.Return != 0 {
		t.Fatalf("result %+v", result)
	}
}

func TestSharpeAnnualizesByBarSpacing(t *testing.T) {
	returns := []float64{0.01, -0.01, 0.02, 0.0}
	from := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	daily := sharpe(returns, from, from.Add(4*24*time.Hour))
	weekly := sharpe(returns, from, from.Add(4*7*24*time.Hour))
	if !near(daily/weekly, math.Sqrt(7)) {
		t.Fatalf("daily %v weekly %v: ratio should be sqrt(7)", daily, weekly)
	}
	if sharpe([]float64{0.01, 0.01}, from, from.AddDate(0, 0, 2)) != 0 {
		t.Fatal("no volatility should give a Sharpe of 0, not infinity")
	}
}

func TestThinKeepsEndpointsAndLimit(t *testing.T) {
	points := make([]Point, 2_501)
	for i := range points {
		points[i].Value = int64(i)
	}
	thinned := thin(points, 1_000)
	if len(thinned) > 1_000 || thinned[0].Value != 0 || thinned[len(thinned)-1].Value != 2_500 {
		t.Fatalf("thinned to %d points, first %d last %d", len(thinned), thinned[0].Value, thinned[len(thinned)-1].Value)
	}
}
