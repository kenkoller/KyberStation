'use client';

import { useEffect, useRef, useState, type MouseEvent, type KeyboardEvent, type ReactNode } from 'react';
import { REGION_LIMITS, useUIStore } from '@/stores/uiStore';
import { ResizeHandle } from '@/components/shared/ResizeHandle';
import { useBreakpoint } from '@/hooks/useBreakpoint';

export interface MainContentABLayoutProps {
  /** The list to choose from. Without one the settings have the whole width. */
  columnA?: ReactNode | null;
  /** The settings of what is chosen in the list. */
  columnB: ReactNode;
  resizeLabel?: string;
  /** On a phone: what the list is called, for the way back to it. */
  listName?: string;
  /** On a phone: a way to the settings that changes nothing, above the list. */
  settingsName?: string;
  /** On a phone: what comes first. */
  startOn?: 'list' | 'settings';
  /** On a phone: when this changes to something, the settings open. For what is chosen outside the list. */
  opens?: string | number | null;
  /** On a phone: go through the list from the settings. For lists where people try one after the other. */
  browse?: boolean;
}

/**
 * A list with the settings of what is chosen in it: beside each other where
 * there is room, one at a time on a phone.
 */
export function MainContentABLayout({ columnA, resizeLabel = 'List width', ...rest }: MainContentABLayoutProps): JSX.Element {
  const columnAWidth = useUIStore((s) => s.columnAWidth);
  const setColumnAWidth = useUIStore((s) => s.setColumnAWidth);
  const { isMobile, isTight } = useBreakpoint();

  if (columnA == null) {
    return (
      <div data-mainab-layout="single" className="flex-1 min-h-0 min-w-0">
        {rest.columnB}
      </div>
    );
  }
  if (isMobile || isTight) return <OneAtATime columnA={columnA} {...rest} />;

  const limits = REGION_LIMITS.columnAWidth;
  return (
    <div data-mainab-layout="split" className="flex flex-1 min-h-0 min-w-0">
      <aside
        data-mainab-column="a"
        aria-label="Section list"
        className="flex-shrink-0 max-w-[42%] overflow-hidden border-r border-border-subtle bg-bg-deep/40"
        style={{ width: columnAWidth }}
      >
        {columnA}
      </aside>
      <ResizeHandle
        orientation="horizontal"
        value={columnAWidth}
        min={limits.min}
        max={limits.max}
        defaultValue={limits.default}
        onChange={setColumnAWidth}
        ariaLabel={resizeLabel}
      />
      <section data-mainab-column="b" aria-label="Section detail" className="flex-1 min-w-0 overflow-hidden">
        {rest.columnB}
      </section>
    </div>
  );
}

/** The arrow at the end of a row, drawn, so nothing reads it out. */
const ROW_ARROWS =
  "[&_[role=option]]:relative [&_[role=option]]:pr-9 [&_[role=option]]:after:absolute [&_[role=option]]:after:right-4 [&_[role=option]]:after:top-1/2 [&_[role=option]]:after:h-2 [&_[role=option]]:after:w-2 [&_[role=option]]:after:-translate-y-1/2 [&_[role=option]]:after:rotate-45 [&_[role=option]]:after:border-r-2 [&_[role=option]]:after:border-t-2 [&_[role=option]]:after:border-text-muted [&_[role=option]]:after:content-['']";

const BAR_BUTTON =
  'inline-flex min-h-[44px] items-center gap-2 px-4 text-ui-sm font-medium text-accent transition-colors hover:bg-bg-surface/60 disabled:text-text-muted';

const ENTRIES = '[role="option"]';

/** The entry a click or key was meant for, unless it was for a button inside it. */
function entryAt(target: EventTarget): Element | null {
  const el = target as Element;
  const inner = el.closest('button, a, input, select, summary');
  if (inner?.closest(ENTRIES)) return null;
  return el.closest(`${ENTRIES}, [data-opens-settings]`);
}

function OneAtATime({
  columnA,
  columnB,
  listName = 'List',
  settingsName,
  startOn = 'list',
  opens = null,
  browse = false,
}: MainContentABLayoutProps): JSX.Element {
  const [settings, setSettings] = useState(startOn === 'settings');
  // What measures itself has to be on screen the first time, and stays as it was left after that.
  const [opened, setOpened] = useState(settings);
  const list = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  const go = (to: 'list' | 'settings') => {
    moved.current = true;
    if (to === 'settings') setOpened(true);
    setSettings(to === 'settings');
  };

  const last = useRef(opens);
  useEffect(() => {
    if (last.current === opens) return;
    last.current = opens;
    if (opens !== null) go('settings');
  }, [opens]);

  // The keyboard and the screen reader come along.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (settings) back.current?.focus();
    else (list.current?.querySelector<HTMLElement>(`${ENTRIES}[aria-selected="true"]`) ?? list.current?.querySelector<HTMLElement>(ENTRIES))?.focus();
  }, [settings]);

  const pick = (e: MouseEvent | KeyboardEvent) => {
    if (entryAt(e.target)) go('settings');
  };
  const step = (by: 1 | -1) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>(ENTRIES) ?? [])];
    const at = all.findIndex((el) => el.getAttribute('aria-selected') === 'true');
    all[(at + by + all.length) % all.length]?.click();
  };

  return (
    <div data-mainab-layout="one" data-showing={settings ? 'settings' : 'list'} className="flex flex-1 min-h-0 min-w-0 flex-col">
      <aside
        ref={list}
        data-mainab-column="a"
        aria-label={listName}
        className={settings ? 'hidden' : `flex min-h-0 flex-1 flex-col ${ROW_ARROWS}`}
        onClick={pick}
        onKeyDown={(e) => {
          // A button's key becomes a click by itself.
          if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).matches(ENTRIES)) pick(e);
        }}
      >
        {settingsName && (
          <button
            type="button"
            data-help="list-settings"
            onClick={() => go('settings')}
            className={`${BAR_BUTTON} w-full shrink-0 justify-between border-b border-border-subtle`}
          >
            {settingsName}
            <span aria-hidden="true" className="mr-1 h-2 w-2 rotate-45 border-r-2 border-t-2 border-current" />
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{columnA}</div>
      </aside>
      <section
        data-mainab-column="b"
        aria-label="Settings"
        className={settings ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}
      >
        <div className="flex shrink-0 items-stretch justify-between border-b border-border-subtle">
          <button ref={back} type="button" data-help="back-to-list" onClick={() => go('list')} className={BAR_BUTTON}>
            <span aria-hidden="true" className="h-2 w-2 -rotate-45 border-l-2 border-t-2 border-current" />
            {listName}
          </button>
          {browse && (
            <span className="flex" data-help="next-in-list">
              <button type="button" aria-label="The one before" onClick={() => step(-1)} className={`${BAR_BUTTON} min-w-[44px] justify-center`}>
                <span aria-hidden="true" className="h-2 w-2 translate-y-0.5 rotate-45 border-l-2 border-t-2 border-current" />
              </button>
              <button type="button" aria-label="The next one" onClick={() => step(1)} className={`${BAR_BUTTON} min-w-[44px] justify-center`}>
                <span aria-hidden="true" className="h-2 w-2 -translate-y-0.5 rotate-45 border-b-2 border-r-2 border-current" />
              </button>
            </span>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{opened && columnB}</div>
      </section>
    </div>
  );
}
