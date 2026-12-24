'use client';

import { forwardRef, memo, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { checkCode, nodesAt, type CheckedCode, type CodeProblem } from '@kyberstation/codegen';
import { bracketsAt, paint, writtenColors, type Run } from './paint';
import { KIND_LABEL, filledIn, stepFor, suggest, wordAt, type Suggestion } from './complete';
import styles from './liveCode.module.css';

export interface CodeEditorHandle {
  /** Replace a part, as if typed, and select something in the new text. */
  replace: (start: number, end: number, text: string, select?: [number, number]) => void;
  select: (start: number, end: number) => void;
}

interface Props {
  code: string;
  checked: CheckedCode;
  problems: readonly CodeProblem[];
  cursor: number;
  onCursor: (at: number) => void;
  onChange: (code: string) => void;
  describedBy: string;
}

const Line = memo(
  function Line({ runs }: { runs: Run[]; look: string }) {
    return (
      <div className={styles.line}>
        {runs.length === 0 ? '\n' : runs.map((run, i) => (
          <span key={i} className={run.className.split(' ').filter(Boolean).map((c) => styles[c]).join(' ')}
            style={run.color ? { boxShadow: `inset 0 -2px ${run.color}` } : undefined}>
            {run.text}
          </span>
        ))}
      </div>
    );
  },
  (a, b) => a.look === b.look,
);

/** The number at the cursor, one step up or down. Red, green and blue stay in range. */
export function nudged(code: string, cursor: number, by: number): { start: number; end: number; text: string } | null {
  const path = nodesAt(checkCode(code).root, cursor);
  const node = path[path.length - 1];
  if (!node || !/^-?\d+$/.test(node.name)) return null;
  const value = Number(node.name);
  const next = value + by * stepFor(value);
  const parent = path[path.length - 2];
  const most = parent?.name === 'Rgb' ? 255 : 2_000_000;
  const least = parent?.name === 'Rgb' || value > 0 ? 0 : -2_000_000;
  return { start: node.start, end: node.end, text: String(Math.min(most, Math.max(least, next))) };
}

/**
 * A plain text field with a colored copy of the text behind it. Both wrap in
 * the same places, so the field keeps the browser's own selection, undo, touch
 * keyboard and screen reader support.
 */
export const CodeEditor = forwardRef<CodeEditorHandle, Props>(function CodeEditor(
  { code, checked, problems, cursor, onCursor, onChange, describedBy }, ref,
) {
  const field = useRef<HTMLTextAreaElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const listId = useId();
  const [list, setList] = useState<{ items: Suggestion[]; at: number } | null>(null);
  const [spot, setSpot] = useState({ left: 0, top: 0 });

  const lines = useMemo(() => {
    const brackets = bracketsAt(checked.root, cursor);
    return paint(code, problems, brackets, writtenColors(checked.root));
  }, [code, checked, problems, cursor]);

  const select = (start: number, end: number) => {
    field.current?.focus();
    field.current?.setSelectionRange(start, end);
    onCursor(end);
  };
  const replace: CodeEditorHandle['replace'] = (start, end, text, wanted) => {
    const el = field.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
    // The only way that keeps the field's own undo. Gone from the standard, still in every browser.
    const typed = document.execCommand?.(text ? 'insertText' : 'delete', false, text);
    if (!typed) onChange(code.slice(0, start) + text + code.slice(end));
    const [from, to] = wanted ?? [text.length, text.length];
    requestAnimationFrame(() => {
      el.setSelectionRange(start + from, start + to);
      onCursor(start + to);
    });
  };
  useImperativeHandle(ref, () => ({ replace, select }));

  useLayoutEffect(() => {
    if (list && mark.current) {
      const { offsetLeft, offsetTop, offsetHeight, parentElement } = mark.current;
      const room = (parentElement?.clientWidth ?? 0) - 300;
      setSpot({ left: Math.max(0, Math.min(offsetLeft, room)), top: offsetTop + offsetHeight + 4 });
    }
  }, [list, cursor, code]);

  const open = (text: string, at: number) => {
    const items = suggest(text, at);
    setList(items.length > 0 ? { items, at: 0 } : null);
  };
  const accept = (item: Suggestion) => {
    const word = wordAt(code, cursor);
    const after = code.slice(word.end).trimStart();
    const full = after.startsWith('<') ? { text: item.name, select: [item.name.length, item.name.length] as [number, number] } : filledIn(item.name);
    setList(null);
    replace(word.start, word.end, full.text, full.select);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === ' ' && e.ctrlKey) {
      e.preventDefault();
      open(code, cursor);
      return;
    }
    if (list) {
      const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (move && !e.altKey) {
        e.preventDefault();
        setList({ ...list, at: (list.at + move + list.items.length) % list.items.length });
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
        e.preventDefault();
        accept(list.items[list.at]!);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setList(null);
        return;
      }
    }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const change = nudged(code, cursor, (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1));
      if (!change) return;
      e.preventDefault();
      replace(change.start, change.end, change.text, [0, change.text.length]);
      return;
    }
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      const { selectionStart, selectionEnd } = e.currentTarget;
      const indent = /[ \t]*/.exec(code.slice(code.lastIndexOf('\n', selectionStart - 1) + 1, selectionStart))![0];
      if (!indent) return;
      e.preventDefault();
      replace(selectionStart, selectionEnd, `\n${indent}`);
    }
  };

  return (
    <div className={styles.editor}>
      <pre aria-hidden className={styles.paint}>
        {lines.map((runs, i) => (
          <Line key={i} runs={runs} look={runs.map((r) => `${r.className}\u0001${r.color ?? ''}\u0001${r.text}`).join('\u0002')} />
        ))}
      </pre>
      {list && (
        <pre aria-hidden className={`${styles.paint} ${styles.measure}`}>
          {code.slice(0, wordAt(code, cursor).start)}<span ref={mark}>{'\u200b'}</span>
        </pre>
      )}
      <textarea
        ref={field}
        value={code}
        aria-label="Style code"
        aria-describedby={describedBy}
        aria-invalid={problems.length > 0}
        aria-autocomplete="list"
        aria-controls={list ? listId : undefined}
        aria-activedescendant={list ? `${listId}-${list.at}` : undefined}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        className={styles.field}
        onChange={(e) => {
          const { value, selectionStart } = e.target;
          const added = value.length > code.length && value.length < code.length + 20;
          onChange(value);
          onCursor(selectionStart);
          if ((added || list) && wordAt(value, selectionStart).typed.length >= 2) open(value, selectionStart);
          else setList(null);
        }}
        onSelect={(e) => {
          const at = e.currentTarget.selectionEnd;
          if (at !== cursor) {
            onCursor(at);
            if (list && wordAt(code, at).start !== wordAt(code, cursor).start) setList(null);
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setList(null)}
      />
      {list && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className={styles.list} style={spot}>
          {list.items.map((item, i) => (
            <li
              key={item.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === list.at}
              ref={i === list.at ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
              onMouseDown={(e) => { e.preventDefault(); accept(item); }}
              className={`px-2 py-1 min-h-[28px] cursor-pointer text-ui-xs ${i === list.at ? 'bg-accent-dim text-text-primary' : 'text-text-secondary'}`}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-mono text-text-primary break-all">{item.name.replace('SaberBase::', '')}</span>
                <span className="shrink-0">{KIND_LABEL[item.kind]}</span>
              </span>
              {i === list.at && item.help && <span className="block mt-0.5">{item.help}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
