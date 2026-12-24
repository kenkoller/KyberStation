'use client';

import { usePlayAllStore } from '@/hooks/usePlayAll';
import { useUIStore } from '@/stores/uiStore';

/** Over the blade: what Play all is showing, or that the preview is paused and how to go on. */
export function StageNotice({ className = 'top-2' }: { className?: string }) {
  const now = usePlayAllStore((s) => s.now);
  const isPaused = useUIStore((s) => s.isPaused);
  const setPaused = useUIStore((s) => s.setPaused);
  return (
    <div role="status" className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center gap-2 ${className}`}>
      {now && (
        <span className="rounded-full border border-border-light bg-bg-deep/85 px-3 py-1 text-ui-sm text-text-primary">
          {now.label} <span className="text-text-muted">{now.index} of {now.of}</span>
        </span>
      )}
      {isPaused && (
        <button
          type="button"
          onClick={() => setPaused(false)}
          title="Everything stands still. Press to go on."
          className="pointer-events-auto rounded-full border border-accent-border bg-bg-deep/85 px-3 py-1 text-ui-sm text-text-primary hover:text-accent"
        >
          Paused. Press to go on
        </button>
      )}
    </div>
  );
}
