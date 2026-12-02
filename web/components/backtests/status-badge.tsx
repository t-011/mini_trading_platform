import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { BacktestStatus } from "@/lib/types";

const TONES: Record<BacktestStatus, BadgeTone> = {
  queued: "neutral",
  running: "primary",
  done: "positive",
  failed: "negative",
};

export function StatusBadge({ status }: { status: BacktestStatus }) {
  return <Badge tone={TONES[status]}>{status}</Badge>;
}
