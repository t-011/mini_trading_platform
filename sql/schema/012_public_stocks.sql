-- +goose Up
INSERT INTO stocks (symbol, name, exchange, asset_type, currency) VALUES
    ('AAPL', 'Apple Inc.', 'NASDAQ', 'stock', 'USD'),
    ('MSFT', 'Microsoft Corporation', 'NASDAQ', 'stock', 'USD'),
    ('NVDA', 'NVIDIA Corporation', 'NASDAQ', 'stock', 'USD'),
    ('AMZN', 'Amazon.com, Inc.', 'NASDAQ', 'stock', 'USD'),
    ('GOOGL', 'Alphabet Inc. Class A', 'NASDAQ', 'stock', 'USD'),
    ('SPY', 'SPDR S&P 500 ETF Trust', 'NYSE ARCA', 'etf', 'USD')
ON CONFLICT (symbol, exchange) DO NOTHING;

-- +goose Down
DELETE FROM stocks WHERE (symbol, exchange) IN (
    ('AAPL', 'NASDAQ'), ('MSFT', 'NASDAQ'), ('NVDA', 'NASDAQ'),
    ('AMZN', 'NASDAQ'), ('GOOGL', 'NASDAQ'), ('SPY', 'NYSE ARCA'));
