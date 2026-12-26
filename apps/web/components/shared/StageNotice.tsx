'use client';

import { waitsInTheDark } from '@kyberstation/codegen';
import { usePlayAllStore } from '@/hooks/usePlayAll';
import { writesInTheAir } from '@/lib/air/photo';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

/** Over the blade: what Play all is showing, that the preview is paused and how to go on, or why a lit blade is dark. */
export function StageNotice({ className = 'top-2' }: { className?: string }) {
  const now = usePlayAllStore((s) => s.now);
  const isPaused = useUIStore((s) => s.isPaused);
  const setPaused = useUIStore((s) => s.setPaused);
  const waits = useBladeStore((s) => writesInTheAir(s.config) && s.bladeState === 'on' && s.motionSim.swing === 0);
  const forBlast = useBladeStore((s) => waitsInTheDark(s.config));
  return (
    <div role="status" className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center gap-2 ${className}`}>
      {now && (
        <span className="rounded-full border border-border-light bg-bg-deep/85 px-3 py-1 text-ui-sm text-text-primary">
          {now.label} <span className="text-text-muted">{now.index} of {now.of}</span>
        </span>
      )}
      {waits && !now && !isPaused && (
        <span className="rounded-full border border-border-light bg-bg-deep/85 px-3 py-1 text-ui-sm text-text-primary">
          {forBlast ? 'Dark for now. Press Blast, then swing it' : 'Dark until you swing it. Drag the blade'}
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
