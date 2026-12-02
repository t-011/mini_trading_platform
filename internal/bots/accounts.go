package bots

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strconv"

	"github.com/google/uuid"

	"github.com/t-011/mini_trading_platform/internal/database"
)

const noLogin = "!"

type Seed struct {
	StockID uuid.UUID
	Cash    int64
	Shares  int64
	Price   int64
}

func EnsureAccount(ctx context.Context, conn *sql.DB, db *database.Queries, email string, seed Seed) (uuid.UUID, error) {
	user, err := db.GetUserByEmail(ctx, email)
	if err == nil {
		return user.ID, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return uuid.Nil, fmt.Errorf("get user: %w", err)
	}

	tx, err := conn.BeginTx(ctx, nil)
	if err != nil {
		return uuid.Nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback()
	qtx := db.WithTx(tx)

	user, err = qtx.CreateUser(ctx, database.CreateUserParams{Email: email, HashedPassword: noLogin})
	if err != nil {
		return uuid.Nil, fmt.Errorf("create user: %w", err)
	}
	if err := qtx.CreateAccountForUserId(ctx, user.ID); err != nil {
		return uuid.Nil, fmt.Errorf("create account: %w", err)
	}
	if err := qtx.Credit(ctx, database.CreditParams{Cost: seed.Cash, UserID: user.ID}); err != nil {
		return uuid.Nil, fmt.Errorf("fund account: %w", err)
	}
	_, err = qtx.CreateTrade(ctx, database.CreateTradeParams{
		UserID:  user.ID,
		StockID: seed.StockID,
		Type:    "buy",
		Qty:     strconv.FormatInt(seed.Shares, 10),
		Price:   seed.Price,
	})
	if err != nil {
		return uuid.Nil, fmt.Errorf("issue shares: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return uuid.Nil, fmt.Errorf("commit: %w", err)
	}
	return user.ID, nil
}
