package api

import (
	"encoding/json"
	"net/http"

	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/backtest"
)

func (cfg *Config) createBacktest(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-type", "application/json")

	var params backtest.Params
	if err := json.NewDecoder(r.Body).Decode(&params); err != nil {
		respondWithError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	userID, ok := userIDFromContext(r.Context())
	if !ok {
		respondWithError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	queued, err := cfg.Backtests.Submit(r.Context(), userID, params)
	if err != nil {
		respondWithServiceError(w, err)
		return
	}

	type respBody struct {
		Backtest backtest.Backtest
	}

	respondWithJSON(w, http.StatusAccepted, respBody{Backtest: queued})
}

func (cfg *Config) getBacktest(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-type", "application/json")

	userID, ok := userIDFromContext(r.Context())
	if !ok {
		respondWithError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "{id} not uuid")
		return
	}

	found, err := cfg.Backtests.Get(r.Context(), userID, id)
	if err != nil {
		respondWithServiceError(w, err)
		return
	}

	type respBody struct {
		Backtest backtest.Backtest
	}

	respondWithJSON(w, http.StatusOK, respBody{Backtest: found})
}

func (cfg *Config) listBacktests(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-type", "application/json")

	userID, ok := userIDFromContext(r.Context())
	if !ok {
		respondWithError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	limit := clamp(parseIntQueries(r, "limit", DEFAULT_LIMIT), MIN_LIMIT, MAX_LIMIT)
	offset := max(parseIntQueries(r, "offset", DEFAULT_OFFSET), 0)

	backtests, err := cfg.Backtests.List(r.Context(), userID, int32(limit), int32(offset))
	if err != nil {
		respondWithServiceError(w, err)
		return
	}

	type respBody struct {
		Backtests []backtest.Backtest
	}

	respondWithJSON(w, http.StatusOK, respBody{Backtests: backtests})
}
