package bots

import (
	"slices"
	"testing"

	"github.com/t-011/mini_trading_platform/internal/database"
)

func TestLadderSnapsToTheStepGrid(t *testing.T) {
	config := MarketMakerConfig{Levels: 2, LevelQty: 10, HalfSpread: 5, Step: 5}
	got := Ladder(10_002.4, config)
	want := []Quote{
		{Side: "buy", Price: 9_995, Qty: 10},
		{Side: "sell", Price: 10_005, Qty: 10},
		{Side: "buy", Price: 9_990, Qty: 10},
		{Side: "sell", Price: 10_010, Qty: 10},
	}
	if !slices.Equal(got, want) {
		t.Fatalf("got %+v\nwant %+v", got, want)
	}
	if moved := Ladder(10_001.1, config); !slices.Equal(moved, want) {
		t.Fatalf("a move inside the grid changed the quotes: %+v", moved)
	}
}

func TestLadderNeverBidsAtOrBelowZero(t *testing.T) {
	for _, quote := range Ladder(7, MarketMakerConfig{Levels: 3, LevelQty: 1, HalfSpread: 5, Step: 5}) {
		if quote.Price <= 0 {
			t.Fatalf("quote %+v", quote)
		}
	}
}

func TestReconcileKeepsMatchingOrders(t *testing.T) {
	open := []database.Order{
		{ID: 1, Side: "buy", Price: 99, Qty: 10},
		{ID: 2, Side: "sell", Price: 101, Qty: 10},
		{ID: 3, Side: "sell", Price: 102, Qty: 10, Filled: 4},
		{ID: 4, Side: "buy", Price: 97, Qty: 10},
		{ID: 5, Side: "buy", Price: 99, Qty: 10},
	}
	desired := []Quote{
		{Side: "buy", Price: 99, Qty: 10},
		{Side: "sell", Price: 101, Qty: 10},
		{Side: "sell", Price: 102, Qty: 10},
		{Side: "buy", Price: 98, Qty: 10},
	}

	stale, missing := Reconcile(open, desired)

	staleIDs := []int64{}
	for _, order := range stale {
		staleIDs = append(staleIDs, order.ID)
	}
	slices.Sort(staleIDs)
	if !slices.Equal(staleIDs, []int64{3, 4, 5}) {
		t.Fatalf("stale %v, want the partly filled, the off-ladder and the duplicate order", staleIDs)
	}
	if !slices.Equal(missing, desired[2:]) {
		t.Fatalf("missing %+v", missing)
	}
}
