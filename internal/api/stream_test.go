package api

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/marketdata"
)

func TestStreamSendsSubscribedStocks(t *testing.T) {
	live := marketdata.NewHub()
	server := httptest.NewServer(NewHandler(&Config{JwtSecret: testSecret, Live: live}))
	defer server.Close()

	watched, other := uuid.New(), uuid.New()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	url := "ws" + strings.TrimPrefix(server.URL, "http") + "/v1/stream?stocks=" + watched.String()
	conn, _, err := websocket.Dial(ctx, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.CloseNow()

	sent := marketdata.Trade{Price: 10_005, Qty: 3, Side: "buy", Time: time.Now().UTC().Truncate(time.Millisecond)}
	go func() {
		for ctx.Err() == nil {
			live.Publish(marketdata.TradeMessage(other, marketdata.Trade{Price: 1}))
			live.Publish(marketdata.TradeMessage(watched, sent))
			time.Sleep(10 * time.Millisecond)
		}
	}()

	var got marketdata.Message
	if err := wsjson.Read(ctx, conn, &got); err != nil {
		t.Fatal(err)
	}
	if got.Type != "trade" || got.StockID != watched || got.Trade == nil || *got.Trade != sent {
		t.Fatalf("got %+v %+v, want %+v", got, got.Trade, sent)
	}
}

func TestStreamRejectsBadStockLists(t *testing.T) {
	handler := NewHandler(&Config{JwtSecret: testSecret, Live: marketdata.NewHub()})
	tooMany := strings.Repeat(uuid.NewString()+",", maxStreamStocks) + uuid.NewString()
	for _, stocks := range []string{"", "not-a-uuid", uuid.NewString() + ",x", tooMany} {
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/v1/stream?stocks="+stocks, nil))
		if recorder.Code != http.StatusBadRequest {
			t.Fatalf("stocks=%.40q: status %d, want 400", stocks, recorder.Code)
		}
	}
}
