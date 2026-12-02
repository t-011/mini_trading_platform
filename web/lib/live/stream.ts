import type { StreamMessage } from "@/lib/types";

const STREAM_URL = process.env.NEXT_PUBLIC_STREAM_URL ?? "ws://localhost:8099/v1/stream";
const MAX_BACKOFF_MS = 15_000;

type Listener = (message: StreamMessage) => void;
type StatusListener = (connected: boolean) => void;

function isStreamMessage(value: unknown): value is StreamMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.StockID === "string" &&
    ((message.Type === "trade" && typeof message.Trade === "object") ||
      (message.Type === "bar" && typeof message.Bar === "object"))
  );
}

class StreamClient {
  private listeners = new Map<string, Set<Listener>>();
  private statusListeners = new Set<StatusListener>();
  private socket: WebSocket | null = null;
  private stockIds = "";
  private retries = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private syncQueued = false;
  connected = false;

  subscribe(stockId: string, listener: Listener) {
    const listeners = this.listeners.get(stockId) ?? new Set();
    listeners.add(listener);
    this.listeners.set(stockId, listeners);
    this.queueSync();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) this.listeners.delete(stockId);
      this.queueSync();
    };
  }

  onStatus(listener: StatusListener) {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  private queueSync() {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      this.sync();
    });
  }

  private sync() {
    const stockIds = [...this.listeners.keys()].sort().join(",");
    if (stockIds === this.stockIds && (this.socket || this.reconnectTimer)) return;
    this.disconnect();
    this.stockIds = stockIds;
    this.retries = 0;
    if (stockIds) this.connect();
  }

  private connect() {
    this.reconnectTimer = undefined;
    const socket = new WebSocket(`${STREAM_URL}?stocks=${this.stockIds}`);
    this.socket = socket;

    socket.onopen = () => {
      this.retries = 0;
      this.setConnected(true);
    };
    socket.onmessage = (event) => {
      let message: unknown;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!isStreamMessage(message)) return;
      for (const listener of this.listeners.get(message.StockID) ?? []) listener(message);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.setConnected(false);
      const delay = Math.min(MAX_BACKOFF_MS, 500 * 2 ** this.retries++);
      this.reconnectTimer = setTimeout(() => this.connect(), delay);
    };
  }

  private disconnect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    this.setConnected(false);
  }

  private setConnected(connected: boolean) {
    if (this.connected === connected) return;
    this.connected = connected;
    for (const listener of this.statusListeners) listener(connected);
  }
}

let client: StreamClient | undefined;

export function liveStream() {
  client ??= new StreamClient();
  return client;
}
