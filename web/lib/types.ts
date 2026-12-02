export type Side = "buy" | "sell";

export type Stock = {
  ID: string;
  Symbol: string;
  Name: string;
  Exchange: string;
  AssetType: "stock" | "etf";
  Currency: string;
};

export type BarInterval = "minute" | "hour" | "day" | "week" | "month";

export type Bar = {
  Bucket: string;
  Open: number;
  High: number;
  Low: number;
  Close: number;
  Volume: number;
};

export type OrderStatus = "open" | "filled" | "canceled" | "rejected";

export type Order = {
  ID: number;
  StockID: string;
  Side: Side;
  Price: number;
  Qty: number;
  Filled: number;
  Canceled: number;
  Status: OrderStatus;
  CreatedAt: string;
};

export type Trade = {
  ID: string;
  StockID: string;
  Type: Side;
  Qty: string;
  Price: number;
  Timestamp: string;
};

export type Holding = {
  StockID: string;
  Symbol: string;
  Name: string;
  Qty: string;
  AvgCost: number;
  LastClose: number;
  MarketValue: number;
  CostBasis: number;
  Unrealized: number;
};

export type Portfolio = {
  Cash: number;
  Holdings: Holding[];
};

export type StrategyKind = "buy_and_hold" | "sma_cross" | "rsi";

export type Strategy = {
  Kind: StrategyKind;
  Fast?: number;
  Slow?: number;
  Period?: number;
  Oversold?: number;
  Overbought?: number;
};

export type BacktestInterval = "minute" | "hour" | "day" | "week";

export type BacktestParams = {
  StockID: string;
  Strategy: Strategy;
  From: string;
  To: string;
  Interval: BacktestInterval;
  Cash: number;
};

export type BacktestStats = {
  Return: number;
  MaxDrawdown: number;
  Sharpe: number;
  Trades: number;
  WinRate: number;
  BuyHold: number;
};

export type BacktestResult = {
  Equity: { Time: string; Value: number }[];
  Fills: { Time: string; Side: Side; Price: number; Qty: number }[];
  Stats: BacktestStats;
};

export type BacktestStatus = "queued" | "running" | "done" | "failed";

export type Backtest = {
  ID: string;
  Status: BacktestStatus;
  Params: BacktestParams;
  Result?: BacktestResult;
  Error?: string;
  CreatedAt: string;
  FinishedAt?: string;
};

export type LiveTrade = { Price: number; Qty: number; Side: Side; Time: string };

export type StreamMessage =
  | { Type: "trade"; StockID: string; Trade: LiveTrade }
  | { Type: "bar"; StockID: string; Bar: Bar };

export const TRADABLE_EXCHANGE = "MINI_EXCHANGE";

export const isTradable = (stock: Pick<Stock, "Exchange">) => stock.Exchange === TRADABLE_EXCHANGE;
