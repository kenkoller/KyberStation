'use client';

// ─── Live sliders, left column: the list, more examples and the sources ───

import type { SerializedBinding } from '@kyberstation/engine';
import { useBladeStore } from '@/stores/bladeStore';
import { getParameter } from '@/lib/parameterGroups';
import { driverName, isFormula, sourceColor, sourceKeyOf, sourceSays } from '@/lib/routing';
import { ModulatorPlateBar } from './ModulatorPlateBar';
import { LIVE_SLIDER_EXAMPLES, type LiveSliderExample } from '@/lib/examples/liveSliders';
import { Examples } from '../composition/ExampleCards';
import { Button } from '../composition/parts';
import { withoutRoute } from '@/lib/firmwareCost';
import { CostBadge } from '../output/CostBadge';
import { RouteNote, useRouteNotes } from './RouteFields';
import { OptionList } from '@/components/shared/OptionList';

const EMPTY_BINDINGS: readonly SerializedBinding[] = [];

export interface RoutingColumnAProps {
  selectedBindingId: string | null;
  onSelect: (id: string | null) => void;
  onRemoved?: () => void;
  onExample?: (example: LiveSliderExample) => void;
  /** Back to the page with the examples, while there is nothing in the list. */
  onBack?: () => void;
  /** How to see what was added last. */
  note?: string | null;
  /** For tests: server rendering only sees the store's initial state. */
  bindings?: readonly SerializedBinding[];
}

export function RoutingColumnA({ selectedBindingId, onSelect, onRemoved, onExample, onBack, note, bindings: bindingsProp }: RoutingColumnAProps): JSX.Element {
  const storeBindings = useBladeStore((s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS);
  const bindings = bindingsProp ?? storeBindings;
  const removeBinding = useBladeStore((s) => s.removeBinding);
  const toggleBindingBypass = useBladeStore((s) => s.toggleBindingBypass);
  const notes = useRouteNotes(bindings);

  return (
    <div className="flex flex-col h-full overflow-y-auto" data-testid="routing-column-a">
      <div className="px-3 py-2 border-b border-border-subtle bg-bg-deep/50 space-y-2" data-testid="routing-column-a-creation">
        <button
          type="button"
          onClick={() => onSelect(null)}
          data-help="route-new"
          data-opens-settings
          className={[
            'w-full min-h-[28px] phone:min-h-[44px] px-2 rounded text-ui-xs border transition-colors',
            selectedBindingId === null
              ? 'bg-accent-dim border-accent-border text-accent'
              : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light',
          ].join(' ')}
          aria-pressed={selectedBindingId === null}
        >
          New live slider
        </button>
      </div>

      {bindings.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3">
          <p className="text-ui-xs text-text-muted">No live sliders yet.</p>
          {onBack && <Button onClick={onBack} help="examples-back">See the examples</Button>}
        </div>
      ) : (
        <OptionList aria-label="Live sliders" data-help="route-row" className="divide-y divide-border-subtle shrink-0">
          {bindings.map((binding) => (
            <RouteRow
              key={binding.id}
              binding={binding}
              report={notes.get(binding.id)}
              isSelected={binding.id === selectedBindingId}
              onSelect={() => onSelect(binding.id)}
              onRemove={() => {
                if (binding.id === selectedBindingId) onSelect(null);
                removeBinding(binding.id);
                onRemoved?.();
              }}
              onToggle={() => toggleBindingBypass(binding.id)}
            />
          ))}
        </OptionList>
      )}

      <p role="status" className="px-3 text-ui-xs text-text-primary [&:not(:empty)]:py-2">{note}</p>
      {bindings.length > 0 && onExample && (
        <div className="px-3 pb-2"><Examples folded examples={LIVE_SLIDER_EXAMPLES} onAdd={onExample} /></div>
      )}
      <div className="px-3 py-2 border-t border-border-subtle">
        <h4 className="text-ui-xs text-text-muted mb-1.5">Sources to drag onto a slider</h4>
        <ModulatorPlateBar />
      </div>
    </div>
  );
}

interface RouteRowProps {
  binding: SerializedBinding;
  report: { live: boolean; note: string | null } | undefined;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onToggle: () => void;
}

function RouteRow({ binding, report, isSelected, onSelect, onRemove, onToggle }: RouteRowProps): JSX.Element {
  const color = sourceColor(binding.source);
  const label = getParameter(binding.target)?.displayName ?? binding.target;
  const off = binding.bypassed === true;
  const percent = Math.round(binding.amount * 100);

  return (
    <li
      id={`routing-binding-row-${binding.id}`}
      role="option"
      aria-selected={isSelected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect();
        }
      }}
      className={[
        'px-3 py-1.5 cursor-pointer outline-none border-l-2 transition-colors focus-visible:bg-bg-surface/80',
        isSelected
          ? 'bg-accent-dim border-l-accent text-accent'
          : 'border-l-transparent text-text-secondary hover:bg-bg-surface/50 hover:text-text-primary',
      ].join(' ')}
      style={isSelected ? undefined : { boxShadow: `inset 3px 0 0 ${color}` }}
      data-bypassed={off ? 'true' : undefined}
    >
      <div className="flex items-center gap-2">
        <span
          className="text-ui-xs flex-1 min-w-0 truncate"
          title={isFormula(binding) ? binding.expression?.source : sourceSays(sourceKeyOf(binding))}
        >
          <span style={isSelected ? undefined : { color }}>{driverName(binding)}</span>
          <span className="text-text-muted" aria-hidden="true"> → </span>
          {label}
        </span>
        <span
          className={['shrink-0 font-mono tabular-nums text-ui-xs text-right', off ? 'opacity-50 line-through' : ''].join(' ')}
        >
          {percent}%
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="shrink-0 min-w-[32px] h-6 phone:h-11 phone:min-w-[44px] px-1 rounded border border-border-subtle text-ui-xs text-text-muted hover:text-text-primary transition-colors"
          style={off ? { color: 'rgb(var(--status-warn))', borderColor: 'rgb(var(--status-warn))' } : undefined}
          title={off ? 'Turn this live slider on' : 'Turn this live slider off'}
          aria-pressed={!off}
          aria-label="Live slider on"
        >
          {off ? 'Off' : 'On'}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="shrink-0 w-6 h-6 phone:h-11 phone:w-11 text-text-muted hover:text-red-400 transition-colors text-ui-sm leading-none"
          title="Remove this live slider"
          data-help="route-remove"
          aria-label="Remove this live slider"
        >
          ×
        </button>
      </div>
      {!off && (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1"><RouteNote report={report} /></div>
          <CostBadge id={binding.id} without={withoutRoute} />
        </div>
      )}
    </li>
  );
}
