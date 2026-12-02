package alpaca

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestBarsFollowsPagesAndConvertsToCents(t *testing.T) {
	pages := map[string]string{
		"": `{"bars":[{"t":"2026-11-30T14:30:00Z","o":230.1,"h":230.555,"l":229.99,"c":230.25,"v":1200}],
		      "symbol":"AAPL","next_page_token":"page2"}`,
		"page2": `{"bars":[{"t":"2026-11-30T14:31:00Z","o":230.25,"h":231,"l":230.2,"c":230.9,"v":800}],
		      "symbol":"AAPL","next_page_token":null}`,
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v2/stocks/AAPL/bars" {
			http.NotFound(w, r)
			return
		}
		if r.Header.Get("APCA-API-KEY-ID") != "key" || r.Header.Get("APCA-API-SECRET-KEY") != "secret" {
			http.Error(w, `{"message":"forbidden"}`, http.StatusForbidden)
			return
		}
		query := r.URL.Query()
		if query.Get("timeframe") != "1Min" || query.Get("feed") != "iex" || query.Get("start") != "2026-11-30T14:00:00Z" {
			http.Error(w, "bad query "+r.URL.RawQuery, http.StatusBadRequest)
			return
		}
		fmt.Fprint(w, pages[query.Get("page_token")])
	}))
	defer server.Close()

	client := New("key", "secret")
	client.BaseURL = server.URL
	from := time.Date(2026, 11, 30, 14, 0, 0, 0, time.UTC)
	bars, err := client.Bars(context.Background(), "AAPL", from, from.Add(time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	if len(bars) != 2 {
		t.Fatalf("got %d bars, want 2", len(bars))
	}
	first := bars[0]
	if first.Open != 23010 || first.High != 23056 || first.Low != 22999 || first.Close != 23025 || first.Volume != 1200 {
		t.Fatalf("first bar %+v", first)
	}
	if !first.Bucket.Equal(time.Date(2026, 11, 30, 14, 30, 0, 0, time.UTC)) || bars[1].Close != 23090 {
		t.Fatalf("bars %+v", bars)
	}
}

func TestBarsReportsProviderErrors(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, `{"message":"invalid symbol"}`, http.StatusUnprocessableEntity)
	}))
	defer server.Close()

	client := New("key", "secret")
	client.BaseURL = server.URL
	_, err := client.Bars(context.Background(), "NOPE", time.Now().Add(-time.Hour), time.Now())
	if err == nil || !strings.Contains(err.Error(), "invalid symbol") {
		t.Fatalf("got %v, want the provider's message", err)
	}
}
