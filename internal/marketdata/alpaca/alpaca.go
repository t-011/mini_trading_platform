package alpaca

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"time"

	"github.com/t-011/mini_trading_platform/internal/marketdata"
)

const (
	DefaultBaseURL = "https://data.alpaca.markets"
	pageLimit      = 10000
)

type Client struct {
	BaseURL   string
	Feed      string
	keyID     string
	secretKey string
	http      *http.Client
}

func New(keyID, secretKey string) *Client {
	return &Client{
		BaseURL:   DefaultBaseURL,
		Feed:      "iex",
		keyID:     keyID,
		secretKey: secretKey,
		http:      &http.Client{Timeout: 30 * time.Second},
	}
}

type barsPage struct {
	Bars          []bar   `json:"bars"`
	NextPageToken *string `json:"next_page_token"`
}

type bar struct {
	Time   time.Time `json:"t"`
	Open   float64   `json:"o"`
	High   float64   `json:"h"`
	Low    float64   `json:"l"`
	Close  float64   `json:"c"`
	Volume float64   `json:"v"`
}

func (client *Client) Bars(ctx context.Context, symbol string, from, to time.Time) ([]marketdata.Bar, error) {
	var bars []marketdata.Bar
	pageToken := ""
	for {
		page, err := client.barsPage(ctx, symbol, from, to, pageToken)
		if err != nil {
			return nil, err
		}
		for _, b := range page.Bars {
			bars = append(bars, b.toBar())
		}
		if page.NextPageToken == nil || *page.NextPageToken == "" {
			return bars, nil
		}
		pageToken = *page.NextPageToken
	}
}

func (client *Client) barsPage(ctx context.Context, symbol string, from, to time.Time, pageToken string) (barsPage, error) {
	query := url.Values{
		"timeframe":  {"1Min"},
		"start":      {from.UTC().Format(time.RFC3339)},
		"end":        {to.UTC().Format(time.RFC3339)},
		"limit":      {fmt.Sprint(pageLimit)},
		"feed":       {client.Feed},
		"adjustment": {"raw"},
	}
	if pageToken != "" {
		query.Set("page_token", pageToken)
	}
	endpoint := fmt.Sprintf("%s/v2/stocks/%s/bars?%s", client.BaseURL, url.PathEscape(symbol), query.Encode())

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return barsPage{}, err
	}
	request.Header.Set("APCA-API-KEY-ID", client.keyID)
	request.Header.Set("APCA-API-SECRET-KEY", client.secretKey)

	response, err := client.http.Do(request)
	if err != nil {
		return barsPage{}, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(response.Body, 1024))
		return barsPage{}, fmt.Errorf("alpaca: %s: %s", response.Status, body)
	}

	var page barsPage
	if err := json.NewDecoder(response.Body).Decode(&page); err != nil {
		return barsPage{}, fmt.Errorf("alpaca: decode bars: %w", err)
	}
	return page, nil
}

func (b bar) toBar() marketdata.Bar {
	return marketdata.Bar{
		Bucket: b.Time,
		Open:   cents(b.Open),
		High:   cents(b.High),
		Low:    cents(b.Low),
		Close:  cents(b.Close),
		Volume: int64(math.Round(b.Volume)),
	}
}

func cents(dollars float64) int64 {
	return int64(math.Round(dollars * 100))
}
