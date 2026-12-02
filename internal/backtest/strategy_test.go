package backtest

import (
	"errors"
	"slices"
	"testing"
)

func TestSpecValidation(t *testing.T) {
	valid := []StrategySpec{
		{Kind: "buy_and_hold"},
		{Kind: "sma_cross", Fast: 20, Slow: 50},
		{Kind: "rsi", Period: 14, Oversold: 30, Overbought: 70},
	}
	for _, spec := range valid {
		if _, err := spec.Strategy(); err != nil {
			t.Errorf("%+v: %v", spec, err)
		}
	}

	invalid := []StrategySpec{
		{},
		{Kind: "martingale"},
		{Kind: "sma_cross", Fast: 50, Slow: 20},
		{Kind: "sma_cross", Fast: 0, Slow: 20},
		{Kind: "rsi", Period: 1, Oversold: 30, Overbought: 70},
		{Kind: "rsi", Period: 14, Oversold: 70, Overbought: 30},
		{Kind: "rsi", Period: 14, Oversold: 30, Overbought: 100},
	}
	for _, spec := range invalid {
		if _, err := spec.Strategy(); !errors.Is(err, ErrBadStrategy) {
			t.Errorf("%+v: got %v, want ErrBadStrategy", spec, err)
		}
	}
}

func TestSMACrossHoldsBetweenCrosses(t *testing.T) {
	closes := []int64{10, 10, 10, 10, 12, 14, 16, 16, 12, 8, 6, 6}
	got := smaCross{fast: 2, slow: 4}.Positions(closes)
	want := []bool{false, false, false, false, true, true, true, true, false, false, false, false}
	if !slices.Equal(got, want) {
		t.Fatalf("positions\n got %v\nwant %v", got, want)
	}
}

func TestSMACrossWaitsForACross(t *testing.T) {
	closes := []int64{1, 2, 3, 4, 5, 6, 7, 8}
	for i, long := range (smaCross{fast: 2, slow: 3}).Positions(closes) {
		if long {
			t.Fatalf("long at %d in a trend that started above the slow average", i)
		}
	}
}

func TestRSIBuysOversoldSellsOverbought(t *testing.T) {
	closes := []int64{100, 90, 80, 70, 60, 70, 80, 90, 100, 110}
	got := rsi{period: 3, oversold: 30, overbought: 70}.Positions(closes)
	want := []bool{false, false, false, true, true, true, true, false, false, false}
	if !slices.Equal(got, want) {
		t.Fatalf("positions\n got %v\nwant %v", got, want)
	}
}

func TestMovingAverage(t *testing.T) {
	got := movingAverage([]int64{1, 2, 3, 4, 5}, 3)
	want := []float64{0, 0, 2, 3, 4}
	if !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}
