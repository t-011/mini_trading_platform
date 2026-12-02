import type { Strategy } from "@/lib/types";

export function strategyLabel(strategy: Strategy) {
  switch (strategy.Kind) {
    case "sma_cross":
      return `SMA ${strategy.Fast}/${strategy.Slow} cross`;
    case "rsi":
      return `RSI ${strategy.Period} (${strategy.Oversold}/${strategy.Overbought})`;
    case "buy_and_hold":
      return "Buy and hold";
  }
}
