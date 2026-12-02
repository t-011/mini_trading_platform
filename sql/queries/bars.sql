-- name: GetBarsByInterval :many
SELECT date_trunc(sqlc.arg(interval)::text, timestamp)::timestamptz AS bucket,
        ((array_agg(open  ORDER BY timestamp ASC ))[1])::bigint AS open,
        max(high)::bigint AS high, min(low)::bigint AS low,
        ((array_agg(close ORDER BY timestamp DESC))[1])::bigint AS close,
        sum(volume)::bigint AS volume
    FROM bars_1min
    WHERE stock_id = sqlc.arg(stock_id)
        AND timestamp >= sqlc.arg(timestamp_from) AND timestamp < sqlc.arg(timestamp_to)
    GROUP BY bucket
    ORDER BY bucket;

-- name: GetLatestClose :one
SELECT close FROM bars_1min
    WHERE stock_id = $1
    ORDER BY timestamp DESC
LIMIT 1;

-- name: GetLatestBarTime :one
SELECT COALESCE(max(timestamp), 'epoch')::timestamptz FROM bars_1min WHERE stock_id = $1;

-- name: AddTradeToBar :exec
INSERT INTO bars_1min (stock_id, open, high, low, close, volume, timestamp)
    VALUES (sqlc.arg(stock_id), sqlc.arg(price), sqlc.arg(price), sqlc.arg(price), sqlc.arg(price),
            sqlc.arg(shares), sqlc.arg(minute))
    ON CONFLICT (stock_id, timestamp) DO UPDATE
    SET high = GREATEST(bars_1min.high, EXCLUDED.high),
        low = LEAST(bars_1min.low, EXCLUDED.low),
        close = EXCLUDED.close,
        volume = bars_1min.volume + EXCLUDED.volume;

-- name: UpsertBars :exec
INSERT INTO bars_1min (stock_id, open, high, low, close, volume, timestamp)
    SELECT sqlc.arg(stock_id)::uuid,
        unnest(sqlc.arg(opens)::bigint[]), unnest(sqlc.arg(highs)::bigint[]),
        unnest(sqlc.arg(lows)::bigint[]), unnest(sqlc.arg(closes)::bigint[]),
        unnest(sqlc.arg(volumes)::bigint[]), unnest(sqlc.arg(timestamps)::timestamptz[])
    ON CONFLICT (stock_id, timestamp) DO UPDATE
    SET open = EXCLUDED.open, high = EXCLUDED.high, low = EXCLUDED.low,
        close = EXCLUDED.close, volume = EXCLUDED.volume;
