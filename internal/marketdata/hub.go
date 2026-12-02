package marketdata

import (
	"sync"
	"time"

	"github.com/google/uuid"
)

const subscriberBuffer = 256

type Trade struct {
	Price int64
	Qty   int64
	Side  string
	Time  time.Time
}

type Bar struct {
	Bucket time.Time
	Open   int64
	High   int64
	Low    int64
	Close  int64
	Volume int64
}

type Message struct {
	Type    string
	StockID uuid.UUID
	Trade   *Trade `json:",omitempty"`
	Bar     *Bar   `json:",omitempty"`
}

func TradeMessage(stockID uuid.UUID, trade Trade) Message {
	return Message{Type: "trade", StockID: stockID, Trade: &trade}
}

func BarMessage(stockID uuid.UUID, bar Bar) Message {
	return Message{Type: "bar", StockID: stockID, Bar: &bar}
}

type Hub struct {
	mu   sync.Mutex
	subs map[uuid.UUID]map[*Subscription]struct{}
}

func NewHub() *Hub {
	return &Hub{subs: map[uuid.UUID]map[*Subscription]struct{}{}}
}

type Subscription struct {
	C        <-chan Message
	messages chan Message
	hub      *Hub
	stockIDs []uuid.UUID
}

func (hub *Hub) Subscribe(stockIDs ...uuid.UUID) *Subscription {
	messages := make(chan Message, subscriberBuffer)
	sub := &Subscription{C: messages, messages: messages, hub: hub, stockIDs: stockIDs}

	hub.mu.Lock()
	defer hub.mu.Unlock()
	for _, stockID := range stockIDs {
		if hub.subs[stockID] == nil {
			hub.subs[stockID] = map[*Subscription]struct{}{}
		}
		hub.subs[stockID][sub] = struct{}{}
	}
	return sub
}

func (sub *Subscription) Close() {
	sub.hub.mu.Lock()
	defer sub.hub.mu.Unlock()
	sub.hub.remove(sub)
}

func (hub *Hub) Publish(msg Message) {
	hub.mu.Lock()
	defer hub.mu.Unlock()
	for sub := range hub.subs[msg.StockID] {
		select {
		case sub.messages <- msg:
		default:
			hub.remove(sub)
		}
	}
}

func (hub *Hub) remove(sub *Subscription) {
	if _, subscribed := hub.subs[sub.stockIDs[0]][sub]; !subscribed {
		return
	}
	for _, stockID := range sub.stockIDs {
		delete(hub.subs[stockID], sub)
		if len(hub.subs[stockID]) == 0 {
			delete(hub.subs, stockID)
		}
	}
	close(sub.messages)
}
