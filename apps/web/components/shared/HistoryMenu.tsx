'use client';

import type { ReactNode } from 'react';
import { Popover } from '@/components/shared/Popover';
import { goToStep, resetToOpened, startAgain } from '@/hooks/useUndoRedo';
import { toCss } from '@/lib/ledColor';
import { openedStep, useHistoryStore } from '@/stores/historyStore';

const row = 'flex min-h-[36px] w-full items-center gap-2.5 rounded-interactive px-2 py-1 text-left text-ui-sm';

/** Reset, and every step to go back or forward to. */
export function HistoryMenu({ className, children = <>History<span aria-hidden="true" className="ml-1">▾</span></> }: { className: string; children?: ReactNode }) {
  return (
    <Popover label="History" button={children} className={className} title="Reset the blade, or go back several steps at once" help="history" width={320}>
      {(close) => <HistorySteps close={close} />}
    </Popover>
  );
}

export function HistorySteps({ close }: { close: () => void }) {
  const past = useHistoryStore((s) => s.past);
  const future = useHistoryStore((s) => s.future);
  const opened = openedStep(past);
  const now = past.length - 1;
  const steps = [...past, ...future];
  const reset = (go: () => void) => () => {
    go();
    close();
  };
  return (
    <div className="space-y-3">
      <section aria-label="Reset">
        <h3 className="px-2 text-ui-xs font-semibold text-text-muted">Reset to</h3>
        <button type="button" data-help="reset" disabled={!opened || opened === past[now]} onClick={reset(resetToOpened)}
          className={`${row} text-text-primary hover:bg-bg-surface disabled:text-text-muted disabled:hover:bg-transparent`}>
          <Dot color={opened?.snapshot.baseColor} />
          <span className="min-w-0">
            <span className="block">How it was when you opened it</span>
            {opened && <span className="block truncate text-ui-xs text-text-muted">{opened === past[now] ? 'Nothing has changed since' : opened.snapshot.name}</span>}
          </span>
        </button>
        <button type="button" data-help="reset" onClick={reset(startAgain)} className={`${row} text-text-primary hover:bg-bg-surface`}>
          <Dot />
          <span className="min-w-0">
            <span className="block">A plain blade</span>
            <span className="block text-ui-xs text-text-muted">Start again. Your saber’s settings stay</span>
          </span>
        </button>
      </section>
      <section aria-label="Steps">
        <h3 className="px-2 text-ui-xs font-semibold text-text-muted">Steps, the newest first</h3>
        <ol className="max-h-72 overflow-y-auto" data-help="history-steps">
          {steps.map((step, i) => ({ step, i })).reverse().map(({ step, i }) => (
            <li key={`${step.timestamp}-${i}`}>
              <button
                type="button"
                aria-current={i === now ? 'step' : undefined}
                onClick={() => goToStep(i)}
                className={`${row} ${i === now ? 'bg-accent-dim text-accent' : i > now ? 'text-text-muted hover:bg-bg-surface' : 'text-text-secondary hover:bg-bg-surface hover:text-text-primary'}`}
              >
                <Dot color={step.snapshot.baseColor} />
                <span className="min-w-0 flex-1 truncate">{step.label}</span>
                {i === now && <span className="shrink-0 text-ui-xs">Now</span>}
                {i > now && <span className="shrink-0 text-ui-xs">Undone</span>}
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Dot({ color }: { color?: { r: number; g: number; b: number } }) {
  return <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border border-border-light" style={color && { background: toCss(color) }} />;
}
