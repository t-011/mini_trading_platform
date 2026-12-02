-- name: CreateBacktest :one
INSERT INTO backtests (user_id, stock_id, params)
    VALUES ($1, $2, $3)
    RETURNING *;

-- name: GetBacktest :one
SELECT * FROM backtests WHERE id = $1 AND user_id = $2;

-- name: ListBacktestsByUser :many
SELECT * FROM backtests
    WHERE user_id = $1
    ORDER BY created_at DESC
    LIMIT $2 OFFSET $3;

-- name: ClaimBacktest :one
UPDATE backtests
    SET status = 'running', started_at = NOW()
    WHERE id = (
        SELECT id FROM backtests
            WHERE status = 'queued'
            ORDER BY created_at
            FOR UPDATE SKIP LOCKED
            LIMIT 1
    )
    RETURNING *;

-- name: FinishBacktest :exec
UPDATE backtests
    SET status = 'done', result = $2, finished_at = NOW()
    WHERE id = $1;

-- name: FailBacktest :exec
UPDATE backtests
    SET status = 'failed', error = $2, finished_at = NOW()
    WHERE id = $1;

-- name: RequeueStaleBacktests :execrows
UPDATE backtests
    SET status = 'queued', started_at = NULL
    WHERE status = 'running' AND started_at < sqlc.arg(started_before)::timestamptz;
