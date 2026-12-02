"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card>
      <CardContent className="grid place-items-center gap-3 py-16 text-center">
        <p className="font-mono text-xs text-muted-foreground">{"[ 503 ]"}</p>
        <h1 className="text-lg font-semibold">We couldn&apos;t load this page</h1>
        <p className="max-w-sm text-sm text-muted-foreground">The trading API may be restarting. Give it a moment and try again.</p>
        <Button variant="outline" onClick={reset}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}
