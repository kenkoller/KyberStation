'use client';

// ─── Routes from button presses and gestures ───
//
// One row for everything the chosen prop file can send to a style. Styles on
// the saber see effects, not buttons, so a row is named after the signal
// (`ROUTE_EVENTS` in codegen) and says how to set it off with this prop
// (`propFileProfiles.ts`).

import { useMemo, useState } from 'react';
import { type PropFileEvent, type SerializedBinding } from '@kyberstation/engine';
import { ROUTE_EVENTS } from '@kyberstation/codegen';
import { useBladeStore } from '@/stores/bladeStore';
import { propEvents, type PropEvent } from '@/lib/propFileProfiles';
import type { PropFile } from '@/lib/propFiles';
import { MODULATOR_DRAG_MIME_TYPE } from '@/hooks/useClickToRoute';
import { getParameter } from '@/lib/parameterGroups';
import { driverName, newBindingId, sourceKeyOf } from '@/lib/routing';

/** The source each event is saved with. The preview plays that one. */
const EVENT_SOURCE_IDS: Readonly<Record<PropFileEvent, string>> = {
  click: 'aux-click',
  'double-click': 'aux-double-click',
  'triple-click': 'aux-double-click',
  'long-press': 'aux-hold',
  hold: 'aux-hold',
  'click-and-hold': 'aux-hold',
  'held-plus-other-click': 'aux-hold',
  swing: 'gesture-swing',
  stab: 'gesture-stab',
  thrust: 'gesture-stab',
  twist: 'gesture-twist',
  shake: 'gesture-shake',
};

const nameOf = (event: PropFileEvent) => ROUTE_EVENTS[event]!.name;
/** Several events are one signal on the saber, so routes are matched by that. */
const signalOf = (event: PropFileEvent) => sourceKeyOf({ source: EVENT_SOURCE_IDS[event], triggerEvent: event });
const ALL_SIGNALS = new Set((Object.keys(EVENT_SOURCE_IDS) as PropFileEvent[]).map(signalOf));

/** What can be dropped on a row. Anything else becomes the row's own source. */
const VALID_EVENT_SOURCE_IDS: readonly string[] = [
  'aux-click',
  'aux-hold',
  'aux-double-click',
  'gesture-twist',
  'gesture-stab',
  'gesture-swing',
  'gesture-clash',
  'gesture-shake',
];

// Stable empty array reference — passing `[]` as a Zustand selector
// fallback creates a new reference every render and triggers an
// infinite-rerender loop. Mirrors the BindingList pattern.
const EMPTY_BINDINGS: readonly SerializedBinding[] = [];

const DEFAULT_TARGET = 'shimmer';
const DEFAULT_AMOUNT = 0.5;

interface ButtonRoutingSubTabProps {
  prop: PropFile;
  /** The prop's switches in config.h; some change what a button does. */
  defines: readonly string[];
}

export function ButtonRoutingSubTab({ prop, defines }: ButtonRoutingSubTabProps) {
  const bindings = useBladeStore(
    (s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS,
  );
  const addBinding = useBladeStore((s) => s.addBinding);
  const removeBinding = useBladeStore((s) => s.removeBinding);

  const events = propEvents(prop.id, defines);

  const routesBySignal = useMemo(() => {
    const map = new Map<string, SerializedBinding[]>();
    for (const b of bindings) {
      const signal = sourceKeyOf(b);
      if (ALL_SIGNALS.has(signal)) map.set(signal, [...(map.get(signal) ?? []), b]);
    }
    return map;
  }, [bindings]);

  // Made with another prop, or before a switch was set.
  const silent = [...routesBySignal].filter(([signal]) => !events.some((event) => signalOf(event.id) === signal));

  const addRoute = (event: PropEvent, source: string) => {
    addBinding({
      id: newBindingId(),
      source,
      expression: null,
      target: DEFAULT_TARGET,
      combinator: 'add',
      amount: DEFAULT_AMOUNT,
      triggerEvent: event.id,
      bypassed: false,
      label: `${nameOf(event.id)} → Shimmer`,
    });
  };

  const onDropForEvent = (event: PropEvent) => (e: React.DragEvent) => {
    e.preventDefault();
    const dragged = e.dataTransfer.getData(MODULATOR_DRAG_MIME_TYPE);
    if (!dragged) return;
    // The row says when it fires, so only an event source fits it.
    addRoute(event, VALID_EVENT_SOURCE_IDS.includes(dragged) ? dragged : EVENT_SOURCE_IDS[event.id]);
  };

  const onDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'link';
  };

  return (
    <div className="space-y-2" data-testid="button-routing-sub-tab">
      <header className="flex items-baseline justify-between gap-2 px-0.5">
        <div className="space-y-0.5">
          <h3 className="text-ui-sm text-accent font-semibold">
            Live sliders moved by buttons and gestures
          </h3>
          <p className="text-ui-xs text-text-muted leading-snug">
            Pick an event to drive Shimmer, then choose another slider on the
            Live sliders page. Each row says how to set it off with the {prop.label}{' '}
            prop file, two buttons and the blade on.
          </p>
        </div>
        <span className="text-ui-xs text-text-muted shrink-0" aria-live="polite">
          {routesBySignal.size} in use
        </span>
      </header>

      {routesBySignal.size === 0 && (
        <div
          role="status"
          className="text-ui-xs text-text-muted italic px-2 py-1.5 border border-dashed border-border-subtle rounded bg-bg-surface/30"
          data-testid="button-routing-empty-state"
        >
          No live sliders yet.
        </div>
      )}

      <ul role="list" className="space-y-1">
        {events.map((event) => (
          <EventRow
            key={event.id}
            testId={`event-row-${event.id}`}
            category={event.category}
            name={nameOf(event.id)}
            description={event.how}
            routed={routesBySignal.get(signalOf(event.id)) ?? []}
            onAdd={() => addRoute(event, EVENT_SOURCE_IDS[event.id])}
            onDrop={onDropForEvent(event)}
            onDragOver={onDragOver}
            onRemoveBinding={removeBinding}
          />
        ))}
        {silent.map(([signal, routed]) => (
          <EventRow
            key={signal}
            testId="event-row-silent"
            name={driverName(routed[0]!)}
            description={`The ${prop.label} prop file, with the switches you set, never sends this. The live slider does nothing on the saber.`}
            routed={routed}
            onRemoveBinding={removeBinding}
          />
        ))}
      </ul>
    </div>
  );
}

// ── Individual event row ────────────────────────────────────────────

interface EventRowProps {
  testId: string;
  /** Unset for a signal this prop doesn't send. */
  category?: PropEvent['category'];
  name: string;
  description: string;
  routed: readonly SerializedBinding[];
  onAdd?: () => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onRemoveBinding: (bindingId: string) => void;
}

function EventRow({
  testId,
  category,
  name,
  description,
  routed,
  onAdd,
  onDrop,
  onDragOver,
  onRemoveBinding,
}: EventRowProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const hasRouting = routed.length > 0;

  return (
    <li
      data-testid={testId}
      data-event-category={category}
      onDragEnter={(e) => {
        if (!onDrop || !e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDragOver={onDragOver}
      onDrop={(e) => {
        setIsDragOver(false);
        onDrop?.(e);
      }}
      className={[
        'flex gap-2 items-center px-2 py-1.5 rounded border transition-colors',
        hasRouting ? 'bg-bg-surface' : 'bg-bg-surface/40',
        isDragOver
          ? 'border-accent bg-accent-dim'
          : onAdd ? 'border-border-subtle' : 'border-[rgb(var(--status-warn))]',
      ].join(' ')}
    >
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {category && (
            <span
              className="text-ui-xs px-1 py-0 rounded bg-bg-deep border border-border-subtle text-text-muted shrink-0"
              aria-hidden="true"
            >
              {category === 'button' ? 'Button' : 'Gesture'}
            </span>
          )}
          <span className="text-ui-sm font-semibold text-text-primary">
            {name}
          </span>
        </div>
        <p className="text-ui-xs text-text-muted leading-snug">
          {description}
        </p>
        {isDragOver && <p className="text-ui-xs text-accent">Drop to add a live slider</p>}
        {hasRouting && (
          <div className="flex flex-wrap items-center gap-1">
            {routed.map((b) => {
              const target = getParameter(b.target)?.displayName ?? b.target;
              return (
                <span
                  key={b.id}
                  data-testid={`event-binding-chip-${b.id}`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-border-subtle bg-bg-deep text-ui-xs"
                  title={`${driverName(b)} → ${target} (${Math.round((b.amount ?? 0) * 100)}%)`}
                >
                  <span className="text-text-secondary">{driverName(b)}</span>
                  <span className="text-text-muted" aria-hidden="true">→</span>
                  <span className="text-accent">{target}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveBinding(b.id)}
                    className="w-6 h-6 text-text-muted hover:text-red-400 transition-colors"
                    aria-label={`Remove the live slider for ${target} on ${name}`}
                    title="Remove this live slider"
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="shrink-0 min-h-[24px] px-2 rounded border border-border-subtle text-ui-xs text-text-secondary hover:text-text-primary hover:border-accent transition-colors"
          aria-label={`Add a live slider for ${name}`}
        >
          Add
        </button>
      )}
    </li>
  );
}

export { EVENT_SOURCE_IDS, VALID_EVENT_SOURCE_IDS };
