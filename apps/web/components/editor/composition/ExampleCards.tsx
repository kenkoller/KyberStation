'use client';

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useSeen } from '@/hooks/useSeen';
import { plainDesign, type Example } from '@/lib/examples/show';
import { useBladeStore } from '@/stores/bladeStore';
import { ExampleBlade, type Play } from './ExampleBlade';

/** Long enough that a pointer on its way elsewhere starts nothing. */
const HOVER_MS = 120;
const SETTLE_MS = 300;

/** The open design, once nobody has changed it for a moment. */
function useSettledDesign(): BladeConfig {
  const config = useBladeStore((s) => s.config);
  const [settled, setSettled] = useState(config);
  useEffect(() => {
    if (config === settled) return;
    const timer = setTimeout(() => setSettled(config), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [config, settled]);
  return useMemo(() => plainDesign(settled), [settled]);
}

/** Keeps the keyboard on the page after a press that takes the pressed button away. `focusNext` names what gets it. */
export function useFocusNext() {
  const page = useRef<HTMLDivElement>(null);
  const next = useRef<string | null>(null);
  useEffect(() => {
    if (!next.current) return;
    page.current?.querySelector<HTMLElement>(next.current)?.focus();
    next.current = null;
  });
  return { page, focusNext: (selector: string) => { next.current = selector; } };
}

interface ExampleCardsProps<T extends Example> {
  examples: readonly T[];
  onAdd: (example: T) => void;
  /** On the button of each card. */
  addWord?: (example: T) => string;
  /** Why this one can't be added now, or null. */
  whyNot?: (example: T) => string | null;
}

/** Examples to start from: each plays on a small blade in the design's own colors, and one press adds it. */
function ExampleCards<T extends Example>({ examples, onAdd, addWord = () => 'Add', whyNot = () => null }: ExampleCardsProps<T>) {
  const design = useSettledDesign();
  const list = useRef<HTMLUListElement>(null);
  const [length, setLength] = useState(210);
  const [playing, setPlaying] = useState<(Play & { id: string }) | null>(null);

  // The saber fills the card, whatever the number in a row.
  useEffect(() => {
    if (!list.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const card = list.current?.firstElementChild?.clientWidth ?? 0;
      if (card > 0) setLength(Math.min(320, Math.max(170, card - 32)));
    });
    observer.observe(list.current);
    return () => observer.disconnect();
  }, []);

  return (
    <ul ref={list} aria-label="Examples" className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,max(232px,23%)),1fr))]">
      {examples.map((example) => (
        <Card key={example.id} example={example} design={design} length={length}
          play={playing?.id === example.id ? playing : null}
          onPlay={(loop) => setPlaying((p) => ({ id: example.id, loop, turn: (p?.turn ?? 0) + 1 }))}
          onStop={() => setPlaying((p) => (p?.id === example.id ? null : p))}
          addWord={addWord(example)} whyNot={whyNot(example)} onAdd={() => onAdd(example)} />
      ))}
    </ul>
  );
}

function Card({ example, design, length, play, onPlay, onStop, addWord, whyNot, onAdd }: {
  example: Example;
  design: BladeConfig;
  length: number;
  play: Play | null;
  onPlay: (loop: boolean) => void;
  onStop: () => void;
  addWord: string;
  whyNot: string | null;
  onAdd: () => void;
}) {
  const card = useRef<HTMLLIElement>(null);
  const { seen } = useSeen(card);
  const still = useReducedMotion();
  const says = useId();
  const over = useRef(false);
  const wait = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(wait.current), []);
  const shown = useMemo(() => example.on(design), [example, design]);

  return (
    <li ref={card} className="flex flex-col overflow-hidden rounded border border-border-subtle bg-bg-surface transition-colors hover:border-border-light"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse' || still) return;
        over.current = true;
        wait.current = setTimeout(() => onPlay(true), HOVER_MS);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        over.current = false;
        clearTimeout(wait.current);
        onStop();
      }}
    >
      <button type="button" data-help="example-play" aria-label={`Play: ${example.name}`} aria-describedby={says}
        onClick={() => { clearTimeout(wait.current); onPlay(over.current); }}
        className="relative flex h-[68px] w-full items-center justify-center overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent">
        <ExampleBlade design={shown} show={example.show} seen={seen} play={play} onEnd={onStop} length={length} />
        {!play && (
          <span aria-hidden="true" className="absolute bottom-2 right-2 border-y-[5px] border-l-[8px] border-y-transparent border-l-white/80" />
        )}
      </button>
      <div className="flex flex-1 items-start gap-2 p-2.5">
        <div className="min-w-0 flex-1">
          <h4 className="text-ui-sm font-medium text-text-primary">{example.name}</h4>
          <p id={says} className="mt-0.5 text-ui-xs text-text-secondary">{example.says}</p>
          {whyNot && <p className="mt-1 text-ui-xs text-text-primary">{whyNot}</p>}
        </div>
        <button type="button" data-help="example-add" aria-label={`${addWord}: ${example.name}`} onClick={onAdd} disabled={whyNot !== null}
          className="min-h-[28px] shrink-0 rounded border border-border-light px-2.5 text-ui-sm text-text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-50 phone:min-h-[44px] phone:px-4">
          {addWord}
        </button>
      </div>
    </li>
  );
}

interface SectionProps<T extends Example> extends ExampleCardsProps<T> {
  /** Something is on the page already, so the examples wait behind one line. */
  folded: boolean;
  /** Anything to know before adding one. */
  note?: ReactNode;
  /** On an empty page: the buttons to make one from nothing. */
  own?: ReactNode;
}

/** The examples of a page: all of it while there is nothing else, one quiet line after that. */
export function Examples<T extends Example>({ folded, note, own, ...cards }: SectionProps<T>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  // After an empty page they start folded again.
  useEffect(() => { if (!folded) setOpen(false); }, [folded]);

  if (!folded) {
    return (
      <section aria-labelledby={id} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="min-w-[220px] flex-1">
            <h3 id={id} className="text-ui-base font-semibold text-text-primary">Start with an example</h3>
            <p className="text-ui-sm text-text-secondary">
              Press a picture to see it move.{note && <> {note}</>}
            </p>
          </div>
          {own && <div className="flex flex-wrap items-center gap-2"><span className="text-ui-sm text-text-secondary">Or make your own:</span>{own}</div>}
        </div>
        <ExampleCards {...cards} />
      </section>
    );
  }
  return (
    <section aria-label="Examples" className="space-y-2 border-t border-border-subtle pt-2">
      <button type="button" data-help="examples-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-secondary transition-colors hover:text-text-primary phone:min-h-[44px]">
        <span aria-hidden="true" className={`h-1.5 w-1.5 border-b-2 border-r-2 border-current ${open ? 'rotate-45' : '-rotate-45'}`} />
        More examples
      </button>
      <div id={id} hidden={!open} className="space-y-2">
        {open && (
          <>
            {note && <p className="text-ui-sm text-text-secondary">{note}</p>}
            <ExampleCards {...cards} />
          </>
        )}
      </div>
    </section>
  );
}
