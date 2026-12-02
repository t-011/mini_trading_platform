import type { Scene } from "@/components/ascii/ascii-canvas";

function grain(col: number, row: number, seed: number) {
  const value = Math.sin(col * 127.1 + row * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

export type MarketScene = Scene & { push(price: number): void };

const TOP = 0.08;
const HEIGHT = 0.42;

export function createMarketScene(history: number[], simulate: boolean): MarketScene {
  let cols = 0;
  let rows = 0;
  let prices = history.length > 0 ? [...history] : [10_000, 10_000];
  let lineRows = new Int16Array(0);
  let lastWalk = 0;

  const layout = () => {
    const visible = prices.slice(-Math.max(cols, 2));
    const padding = Math.max((Math.max(...visible) - Math.min(...visible)) * 0.15, 5);
    const low = Math.min(...visible) - padding;
    const high = Math.max(...visible) + padding;
    lineRows = new Int16Array(cols);
    for (let col = 0; col < cols; col++) {
      const position = (col / Math.max(cols - 1, 1)) * (visible.length - 1);
      const left = visible[Math.floor(position)]!;
      const right = visible[Math.ceil(position)]!;
      const price = left + (right - left) * (position - Math.floor(position));
      lineRows[col] = Math.round(rows * (TOP + (1 - (price - low) / (high - low)) * HEIGHT));
    }
  };

  const append = (price: number) => {
    prices.push(price);
    if (prices.length > cols * 2) prices = prices.slice(-cols);
    layout();
  };

  return {
    resize(nextCols, nextRows) {
      cols = nextCols;
      rows = nextRows;
      layout();
    },
    push: append,
    step(time) {
      if (!simulate || time - lastWalk < 140) return;
      lastWalk = time;
      const last = prices.at(-1)!;
      append(last + (10_000 - last) * 0.002 + (Math.random() - 0.5) * 40);
    },
    value(col, row, time) {
      const line = lineRows[col] ?? 0;
      const previous = lineRows[col - 1] ?? line;
      if (row === line) return 1;
      if ((row > line && row < previous) || (row < line && row > previous)) return 0.85;
      if (row > line) {
        const depth = (row - line) / Math.max(1, rows - line);
        const shimmer = 0.78 + 0.22 * Math.sin(col * 0.55 + row * 0.35 - time * 0.0025);
        return 0.6 * (1 - depth) ** 1.6 * shimmer;
      }
      if (col % 12 === 0 && row % 2 === 0) return 0.1;
      return grain(col, row, Math.floor(time / 600)) < 0.035 ? 0.18 : 0;
    },
  };
}

export function createWaveScene(): Scene {
  let cols = 1;
  let rows = 1;
  return {
    resize(nextCols, nextRows) {
      cols = nextCols;
      rows = nextRows;
    },
    step() {},
    value(col, row, time) {
      const x = col / cols;
      const y = row / rows;
      const wave =
        Math.sin(x * 9 + time * 0.0009) * Math.cos(y * 7 - time * 0.0007) +
        Math.sin((x + y) * 6 - time * 0.0005) * 0.6;
      return Math.max(0, (wave + 0.4) / 2.6) ** 1.6;
    },
  };
}
