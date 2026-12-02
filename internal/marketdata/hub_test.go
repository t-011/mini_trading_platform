package marketdata

import (
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestHubRoutesByStock(t *testing.T) {
	hub := NewHub()
	apple, mini := uuid.New(), uuid.New()
	both := hub.Subscribe(apple, mini)
	onlyMini := hub.Subscribe(mini)
	defer both.Close()
	defer onlyMini.Close()

	hub.Publish(BarMessage(apple, Bar{Close: 1}))
	hub.Publish(TradeMessage(mini, Trade{Price: 2}))

	if msg := <-both.C; msg.StockID != apple || msg.Bar.Close != 1 {
		t.Fatalf("first message %+v", msg)
	}
	if msg := <-both.C; msg.StockID != mini || msg.Trade.Price != 2 {
		t.Fatalf("second message %+v", msg)
	}
	if msg := <-onlyMini.C; msg.StockID != mini {
		t.Fatalf("mini subscriber got %+v", msg)
	}
	select {
	case msg := <-onlyMini.C:
		t.Fatalf("mini subscriber got another stock's message %+v", msg)
	default:
	}
}

func TestHubDropsSlowSubscribers(t *testing.T) {
	hub := NewHub()
	stockID := uuid.New()
	slow := hub.Subscribe(stockID)
	fast := hub.Subscribe(stockID)
	defer fast.Close()

	for range subscriberBuffer + 1 {
		hub.Publish(TradeMessage(stockID, Trade{}))
		<-fast.C
	}

	received := 0
	for range slow.C {
		received++
	}
	if received != subscriberBuffer {
		t.Fatalf("slow subscriber got %d messages before being dropped, want %d", received, subscriberBuffer)
	}
	slow.Close()

	hub.Publish(TradeMessage(stockID, Trade{}))
	select {
	case <-fast.C:
	case <-time.After(time.Second):
		t.Fatal("fast subscriber was dropped too")
	}
}

func TestSubscriptionCloseStopsDelivery(t *testing.T) {
	hub := NewHub()
	stockID := uuid.New()
	sub := hub.Subscribe(stockID)
	sub.Close()
	sub.Close()

	hub.Publish(TradeMessage(stockID, Trade{}))
	if _, open := <-sub.C; open {
		t.Fatal("closed subscription still receives messages")
	}
}
