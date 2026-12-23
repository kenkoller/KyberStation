'use client';

// ─── Routes from button presses and gestures ───
//
// One row per event of the prop file. Styles on the saber see effects, not
// buttons, so each row says which signal really sets it off (`ROUTE_EVENTS`
// in codegen).

import { useMemo, useState } from 'react';
import { type SerializedBinding } from '@kyberstation/engine';
import { useBladeStore } from '@/stores/bladeStore';
import {
  type PropFileProfile,
  type ButtonEvent,
  type GestureEvent,
} from '@/lib/propFileProfiles';
import { MODULATOR_DRAG_MIME_TYPE } from '@/hooks/useClickToRoute';
import { ROUTE_EVENTS } from '@kyberstation/codegen';
import { getParameter } from '@/lib/parameterGroups';
import { driverName, newBindingId } from '@/lib/routing';

// ─── Event metadata ───────────────────────────────────────────────────
//
// Human-readable labels + one-line descriptions for every prop-file
// event the UI surfaces. Kept here rather than in propFileProfiles so
// that registry stays vocabulary-only (no UI copy mixed in).

interface PropFileEventMeta {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly category: 'button' | 'gesture';
  /**
   * Default modulator id to pair with this event when the user drops a
   * plate that doesn't match any category-specific id. Used as the
   * source for the binding's continuous decay envelope. The 8
   * aux/gesture modulator IDs here mirror the registry in
   * `packages/engine/src/modulation/registry.ts`.
   */
  readonly defaultSourceId: string;
}

const BUTTON_EVENT_META: Record<ButtonEvent, PropFileEventMeta> = {
  'click': {
    id: 'click',
    label: 'Click',
    description: ROUTE_EVENTS['click']!.says,
    category: 'button',
    defaultSourceId: 'aux-click',
  },
  'long-press': {
    id: 'long-press',
    label: 'Long Press',
    description: ROUTE_EVENTS['long-press']!.says,
    category: 'button',
    defaultSourceId: 'aux-hold',
  },
  'hold': {
    id: 'hold',
    label: 'Hold',
    description: ROUTE_EVENTS['hold']!.says,
    category: 'button',
    defaultSourceId: 'aux-hold',
  },
  'double-click': {
    id: 'double-click',
    label: 'Double-Click',
    description: ROUTE_EVENTS['double-click']!.says,
    category: 'button',
    defaultSourceId: 'aux-double-click',
  },
  'triple-click': {
    id: 'triple-click',
    label: 'Triple-Click',
    description: ROUTE_EVENTS['triple-click']!.says,
    category: 'button',
    defaultSourceId: 'aux-double-click',
  },
  'click-and-hold': {
    id: 'click-and-hold',
    label: 'Click + Hold',
    description: ROUTE_EVENTS['click-and-hold']!.says,
    category: 'button',
    defaultSourceId: 'aux-hold',
  },
  'held-plus-other-click': {
    id: 'held-plus-other-click',
    label: 'Held + Other Click',
    description: ROUTE_EVENTS['held-plus-other-click']!.says,
    category: 'button',
    defaultSourceId: 'aux-hold',
  },
};

const GESTURE_EVENT_META: Record<GestureEvent, PropFileEventMeta> = {
  'swing': {
    id: 'swing',
    label: 'Swing',
    description: ROUTE_EVENTS['swing']!.says,
    category: 'gesture',
    defaultSourceId: 'gesture-swing',
  },
  'stab': {
    id: 'stab',
    label: 'Stab',
    description: ROUTE_EVENTS['stab']!.says,
    category: 'gesture',
    defaultSourceId: 'gesture-stab',
  },
  'thrust': {
    id: 'thrust',
    label: 'Thrust',
    description: ROUTE_EVENTS['thrust']!.says,
    category: 'gesture',
    defaultSourceId: 'gesture-stab',
  },
  'twist': {
    id: 'twist',
    label: 'Twist',
    description: ROUTE_EVENTS['twist']!.says,
    category: 'gesture',
    defaultSourceId: 'gesture-twist',
  },
  'shake': {
    id: 'shake',
    label: 'Shake',
    description: ROUTE_EVENTS['shake']!.says,
    category: 'gesture',
    defaultSourceId: 'gesture-shake',
  },
};

// ─── Valid source modulators for triggerEvent bindings ────────────────
//
// The engine validates that when `triggerEvent` is set, the binding's
// source must be one of the 8 aux/gesture event modulators. The drop
// handler enforces this UI-side too — drops carrying a non-event source
// id silently fall back to the event's `defaultSourceId`.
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
  /** The currently-active prop-file profile. */
  profile: PropFileProfile;
}

export function ButtonRoutingSubTab({ profile }: ButtonRoutingSubTabProps) {
  const bindings = useBladeStore(
    (s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS,
  );
  const addBinding = useBladeStore((s) => s.addBinding);
  const removeBinding = useBladeStore((s) => s.removeBinding);

  // Build the ordered event roster from the profile. Buttons first,
  // gestures second — mirrors ModulatorPlateBar's BUTTON-then-GESTURE
  // ordering so users see a parallel mental model in both surfaces.
  const eventRows = useMemo<readonly PropFileEventMeta[]>(() => {
    const rows: PropFileEventMeta[] = [];
    for (const ev of profile.buttonEvents) {
      rows.push(BUTTON_EVENT_META[ev]);
    }
    for (const ev of profile.gestureEvents) {
      rows.push(GESTURE_EVENT_META[ev]);
    }
    return rows;
  }, [profile.buttonEvents, profile.gestureEvents]);

  // Bindings keyed by triggerEvent — used to render routed-event chips.
  // A given event may have multiple bindings (e.g. one for shimmer, one
  // for blast color); we surface them all.
  const bindingsByEvent = useMemo(() => {
    const map = new Map<string, SerializedBinding[]>();
    for (const b of bindings) {
      if (b.triggerEvent === undefined) continue;
      const list = map.get(b.triggerEvent) ?? [];
      list.push(b);
      map.set(b.triggerEvent, list);
    }
    return map;
  }, [bindings]);

  const totalRoutedEvents = bindingsByEvent.size;

  const addRoute = (event: PropFileEventMeta, source: string) => {
    addBinding({
      id: newBindingId(),
      source,
      expression: null,
      target: DEFAULT_TARGET,
      combinator: 'add',
      amount: DEFAULT_AMOUNT,
      triggerEvent: event.id,
      bypassed: false,
      label: `${event.label} → Shimmer`,
    });
  };

  const onDropForEvent = (event: PropFileEventMeta) => (e: React.DragEvent) => {
    e.preventDefault();
    const dragged = e.dataTransfer.getData(MODULATOR_DRAG_MIME_TYPE);
    if (!dragged) return;
    // The row says when it fires, so only an event source fits it.
    addRoute(event, VALID_EVENT_SOURCE_IDS.includes(dragged) ? dragged : event.defaultSourceId);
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
            Button and gesture routes
          </h3>
          <p className="text-ui-xs text-text-muted leading-snug">
            Pick an event to drive Shimmer, then choose another slider on the
            Routing page. Each row says what sets it off on the saber with{' '}
            {profile.displayName}.
          </p>
        </div>
        <span className="text-ui-xs text-text-muted shrink-0" aria-live="polite">
          {totalRoutedEvents} routed
        </span>
      </header>

      {totalRoutedEvents === 0 && (
        <div
          role="status"
          className="text-ui-xs text-text-muted italic px-2 py-1.5 border border-dashed border-border-subtle/60 rounded bg-bg-surface/30"
          data-testid="button-routing-empty-state"
        >
          No routes yet.
        </div>
      )}

      <ul role="list" className="space-y-1">
        {eventRows.map((event) => {
          const routed = bindingsByEvent.get(event.id) ?? [];
          return (
            <EventRow
              key={`${event.category}-${event.id}`}
              event={event}
              routed={routed}
              onAdd={() => addRoute(event, event.defaultSourceId)}
              onDrop={onDropForEvent(event)}
              onDragOver={onDragOver}
              onRemoveBinding={(bindingId) => removeBinding(bindingId)}
            />
          );
        })}
      </ul>
    </div>
  );
}

// ── Individual event row ────────────────────────────────────────────

interface EventRowProps {
  event: PropFileEventMeta;
  routed: readonly SerializedBinding[];
  onAdd: () => void;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onRemoveBinding: (bindingId: string) => void;
}

function EventRow({
  event,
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
      data-testid={`event-row-${event.id}`}
      data-event-category={event.category}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDragOver={onDragOver}
      onDrop={(e) => {
        setIsDragOver(false);
        onDrop(e);
      }}
      className={[
        'grid gap-2 items-center px-2 py-1.5 rounded border transition-colors',
        hasRouting ? 'bg-bg-surface' : 'bg-bg-surface/40',
        isDragOver
          ? 'border-accent bg-accent-dim/40'
          : 'border-border-subtle',
      ].join(' ')}
      style={{
        gridTemplateColumns: 'minmax(120px, 180px) 1fr auto',
      }}
    >
      {/* Event label + description */}
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span
            className="text-ui-xs px-1 py-0 rounded bg-bg-deep border border-border-subtle text-text-muted shrink-0"
            aria-hidden="true"
          >
            {event.category === 'button' ? 'Button' : 'Gesture'}
          </span>
          <span className="text-ui-sm font-semibold text-text-primary truncate">
            {event.label}
          </span>
        </div>
        <p className="text-ui-xs text-text-muted leading-snug">
          {event.description}
        </p>
      </div>

      {/* Drop zone / routed chips */}
      <div className="min-w-0 flex flex-wrap items-center gap-1">
        {hasRouting ? (
          routed.map((b) => (
            <span
              key={b.id}
              data-testid={`event-binding-chip-${b.id}`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-border-subtle bg-bg-deep text-ui-xs"
              title={`${driverName(b)} → ${getParameter(b.target)?.displayName ?? b.target} (${Math.round((b.amount ?? 0) * 100)}%)`}
            >
              <span className="text-text-secondary">{driverName(b)}</span>
              <span className="text-text-muted" aria-hidden="true">→</span>
              <span className="text-accent">{getParameter(b.target)?.displayName ?? b.target}</span>
              <button
                type="button"
                onClick={() => onRemoveBinding(b.id)}
                className="w-6 h-6 text-text-muted hover:text-red-400 transition-colors"
                aria-label={`Remove the route to ${getParameter(b.target)?.displayName ?? b.target} on ${event.label}`}
                title="Remove this route"
              >
                ×
              </button>
            </span>
          ))
        ) : (
          isDragOver && <span className="text-ui-xs text-accent">Drop to add a route</span>
        )}
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="shrink-0 min-h-[24px] px-2 rounded border border-border-subtle text-ui-xs text-text-secondary hover:text-text-primary hover:border-accent transition-colors"
        aria-label={`Add a route for ${event.label}`}
      >
        Add route
      </button>
    </li>
  );
}

// ─── Re-export for tests + parent ────────────────────────────────────

export { BUTTON_EVENT_META, GESTURE_EVENT_META, VALID_EVENT_SOURCE_IDS };
