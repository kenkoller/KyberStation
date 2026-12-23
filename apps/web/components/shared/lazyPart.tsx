'use client';

import { useEffect, useState, type ComponentType } from 'react';
import styles from './lazyPart.module.css';

export interface LazyPartOptions<P> {
  /** What people call it, used as "Loading <name>…". */
  name: string;
  /** How much of the page it stands in for while it loads. Default 'panel'. */
  as?: 'panel' | 'dialog' | 'screen';
  /** Lets people back out of something that is loading or didn't load. */
  onClose?: (props: P) => void;
  /** The button for that, once loading failed. Default 'Close'. */
  closeLabel?: string;
}

export type LazyPart<P> = ComponentType<P> & {
  /** Starts the download, for something people are about to open. Never throws. */
  preload: () => void;
};

/**
 * A component whose code is downloaded the first time it is shown.
 *
 * Unlike `next/dynamic`, a part that has already loaded renders at once, with
 * no loading state in between, and a failed download can be tried again. That
 * happens to anyone whose tab is older than the last deploy.
 */
export function lazyPart<P extends object>(
  load: () => Promise<ComponentType<P>>,
  options: LazyPartOptions<P>,
): LazyPart<P> {
  let Loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  const request = () =>
    (pending ??= load().then(
      (component) => {
        Loaded = component;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      },
    ));

  function Part(props: P) {
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

    useEffect(() => {
      let shown = true;
      request().then(
        () => shown && setState('ready'),
        (error: unknown) => {
          console.error(`Could not load ${options.name}`, error);
          if (shown) setState('failed');
        },
      );
      return () => {
        shown = false;
      };
    }, [attempt]);

    if (Loaded) return <Loaded {...props} />;
    const { name, as = 'panel', onClose, closeLabel = 'Close' } = options;
    return (
      <LazyNotice
        name={name}
        as={as}
        failed={state === 'failed'}
        onRetry={() => {
          setState('loading');
          setAttempt((n) => n + 1);
        }}
        onClose={onClose && (() => onClose(props))}
        closeLabel={closeLabel}
      />
    );
  }

  return Object.assign(Part, { preload: () => void request().catch(() => {}) });
}

/**
 * True from the first time `open` is. Keeps a dialog mounted after it closes,
 * so what someone typed into it is still there when they open it again.
 */
export function useOpened(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return open || opened;
}

const FRAME = {
  panel: 'flex-1 min-w-0 min-h-[160px] h-full w-full',
  dialog: 'fixed inset-0 z-50 bg-black/60',
  screen: 'min-h-[100dvh] bg-bg-deep',
} as const;

const BUTTON = 'min-h-[32px] px-3 rounded text-ui-sm border transition-colors';
const PLAIN = `${BUTTON} border-border-subtle text-text-secondary hover:text-text-primary`;

interface LazyNoticeProps {
  name: string;
  as: keyof typeof FRAME;
  failed: boolean;
  onRetry: () => void;
  onClose?: () => void;
  closeLabel: string;
}

function LazyNotice({ name, as, failed, onRetry, onClose, closeLabel }: LazyNoticeProps) {
  const box = as === 'dialog' ? 'rounded-lg border border-border-subtle bg-bg-secondary p-5' : 'p-4';
  return (
    <div className={`${FRAME[as]} ${failed ? '' : styles.late} flex items-center justify-center font-sans`}>
      {failed ? (
        <div role="alert" className={`${box} max-w-sm space-y-3`}>
          <p className="text-ui-sm text-text-primary">Couldn&apos;t load {name}.</p>
          <p className="text-ui-sm text-text-secondary">
            Check your connection and try again. If KyberStation was updated while this page was open, reload it. Your
            design is kept.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onRetry}
              className={`${BUTTON} border-accent-border text-accent hover:bg-accent/10`}
            >
              Try again
            </button>
            <button type="button" onClick={() => window.location.reload()} className={PLAIN}>
              Reload the page
            </button>
            {onClose && (
              <button type="button" onClick={onClose} className={PLAIN}>
                {closeLabel}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div role="status" className={`${box} flex items-center gap-3 text-ui-sm text-text-secondary`}>
          Loading {name}…
          {onClose && (
            <button type="button" onClick={onClose} className={PLAIN}>
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  );
}
