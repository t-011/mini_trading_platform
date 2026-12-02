package api

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"github.com/google/uuid"
)

const (
	maxStreamStocks    = 50
	streamWriteTimeout = 10 * time.Second
	streamPingInterval = 30 * time.Second
)

var errBadStreamStocks = errors.New("stocks must be 1 to 50 comma-separated stock ids")

func (cfg *Config) streamPrices(w http.ResponseWriter, r *http.Request) {
	stockIDs, err := parseStockIDs(r.URL.Query().Get("stocks"))
	if err != nil {
		w.Header().Set("Content-type", "application/json")
		respondWithError(w, http.StatusBadRequest, err.Error())
		return
	}

	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: []string{"*"}})
	if err != nil {
		return
	}
	defer conn.CloseNow()

	sub := cfg.Live.Subscribe(stockIDs...)
	defer sub.Close()

	ctx := conn.CloseRead(r.Context())
	ping := time.NewTicker(streamPingInterval)
	defer ping.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case msg, open := <-sub.C:
			if !open {
				conn.Close(websocket.StatusTryAgainLater, "too slow, reconnect")
				return
			}
			if err := withTimeout(ctx, func(ctx context.Context) error { return wsjson.Write(ctx, conn, msg) }); err != nil {
				return
			}
		case <-ping.C:
			if err := withTimeout(ctx, conn.Ping); err != nil {
				return
			}
		}
	}
}

func withTimeout(ctx context.Context, do func(context.Context) error) error {
	ctx, cancel := context.WithTimeout(ctx, streamWriteTimeout)
	defer cancel()
	return do(ctx)
}

func parseStockIDs(list string) ([]uuid.UUID, error) {
	parts := strings.Split(list, ",")
	if list == "" || len(parts) > maxStreamStocks {
		return nil, errBadStreamStocks
	}
	stockIDs := make([]uuid.UUID, 0, len(parts))
	for _, part := range parts {
		stockID, err := uuid.Parse(strings.TrimSpace(part))
		if err != nil {
			return nil, errBadStreamStocks
		}
		stockIDs = append(stockIDs, stockID)
	}
	return stockIDs, nil
}
