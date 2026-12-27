// src/components/feedback/load-failed.tsx
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";

export interface LoadFailedProps {
  /** What did not arrive, as the sentence starts: "The rooms". */
  what: string;
  onRetry: () => void;
  className?: string;
}

/** For a read that failed. An empty state there would claim there is nothing to show. */
export function LoadFailed({ what, onRetry, className }: LoadFailedProps) {
  return (
    <EmptyState icon={CloudOff} title={`${what} could not be loaded.`} className={className}>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </EmptyState>
  );
}
