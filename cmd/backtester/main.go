package main

import (
	"context"
	"database/sql"
	"log"
	"os"
	"os/signal"
	"runtime"
	"strconv"
	"sync"
	"syscall"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"

	"github.com/t-011/mini_trading_platform/internal/backtest"
	"github.com/t-011/mini_trading_platform/internal/database"
)

func main() {
	_ = godotenv.Load()

	db, err := sql.Open("postgres", os.Getenv("DB_URL"))
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	workers := runtime.NumCPU()
	if n, err := strconv.Atoi(os.Getenv("BACKTEST_WORKERS")); err == nil && n > 0 {
		workers = n
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	worker := backtest.NewWorker(database.New(db))
	var running sync.WaitGroup
	for range workers {
		running.Go(func() { worker.Run(ctx) })
	}
	log.Printf("backtester: %d workers", workers)
	running.Wait()
}
