'use client';

// ─── Live sliders, right column: a new one, or the one picked on the left ───

import { useState } from 'react';
import type { SerializedBinding } from '@kyberstation/engine';
import { useBladeStore } from '@/stores/bladeStore';
import { getParameter } from '@/lib/parameterGroups';
import { driverName, fromSourceKey, isFormula, sourceColor, sourceKeyOf } from '@/lib/routing';
import { RouteTargets } from '../tuning/RouteTargets';
import { AddBindingForm } from './AddBindingForm';
import { ExpressionEditor } from './ExpressionEditor';
import { AmountField, CombineField, RouteNote, SourceField, TargetField, useRouteNotes } from './RouteFields';

const EMPTY_BINDINGS: readonly SerializedBinding[] = [];
const FORMULA_COLOR = 'rgb(var(--status-magenta))';

export interface RoutingColumnBProps {
  selectedBindingId: string | null;
  onClearSelection: () => void;
  onSelect?: (id: string) => void;
  /** For tests: server rendering only sees the store's initial state. */
  bindings?: readonly SerializedBinding[];
}

export function RoutingColumnB({
  selectedBindingId,
  onClearSelection,
  onSelect,
  bindings: bindingsProp,
}: RoutingColumnBProps): JSX.Element {
  const storeBindings = useBladeStore((s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS);
  const bindings = bindingsProp ?? storeBindings;
  const selected = bindings.find((b) => b.id === selectedBindingId);

  if (selected) return <EditRoute key={selected.id} binding={selected} bindings={bindings} />;
  return <NewRoute removed={selectedBindingId !== null} onDismiss={onClearSelection} onAdded={onSelect} />;
}

function NewRoute({
  removed,
  onDismiss,
  onAdded,
}: {
  removed: boolean;
  onDismiss: () => void;
  onAdded?: (id: string) => void;
}): JSX.Element {
  return (
    <div className="flex flex-col h-full" data-testid="routing-column-b-empty">
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <h3 className="text-ui-sm text-text-primary">New live slider</h3>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {removed && (
          <p
            className="flex items-center gap-2 rounded border border-border-subtle bg-bg-surface px-3 py-2 text-ui-xs text-text-muted"
            role="status"
          >
            That live slider is gone.
            <button type="button" onClick={onDismiss} className="min-h-[24px] px-1 underline text-text-secondary hover:text-text-primary">
              Dismiss
            </button>
          </p>
        )}
        <AddBindingForm onAdded={onAdded} />
        <p className="text-ui-xs text-text-muted leading-relaxed">
          The slider follows its source for as long as the blade is on. The exported code does the same.
        </p>
        <RouteTargets />
      </div>
    </div>
  );
}

function EditRoute({ binding, bindings }: { binding: SerializedBinding; bindings: readonly SerializedBinding[] }): JSX.Element {
  const updateBinding = useBladeStore((s) => s.updateBinding);
  const removeBinding = useBladeStore((s) => s.removeBinding);
  const toggleBindingBypass = useBladeStore((s) => s.toggleBindingBypass);
  const [editing, setEditing] = useState(false);
  const report = useRouteNotes(bindings).get(binding.id);

  const label = getParameter(binding.target)?.displayName ?? binding.target;
  const off = binding.bypassed === true;

  return (
    <div className="flex flex-col h-full" data-testid="routing-column-b-edit">
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <h3 className="flex items-center gap-2 flex-wrap text-ui-sm text-text-primary">
          <span style={{ color: sourceColor(binding.source) }}>{driverName(binding)}</span>
          <span className="text-text-muted" aria-hidden="true">→</span>
          <span>{label}</span>
        </h3>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => toggleBindingBypass(binding.id)}
            className="flex-1 min-h-[28px] phone:min-h-[44px] px-3 rounded border border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light transition-colors text-ui-xs"
            style={off ? { color: 'rgb(var(--status-warn))', borderColor: 'rgb(var(--status-warn))' } : undefined}
            aria-pressed={off}
          >
            {off ? 'Turn on' : 'Turn off'}
          </button>
          <button
            type="button"
            onClick={() => removeBinding(binding.id)}
            className="min-h-[28px] phone:min-h-[44px] px-3 rounded border border-border-subtle bg-bg-surface text-text-muted hover:text-red-400 hover:border-red-400 transition-colors text-ui-xs"
          >
            Remove
          </button>
        </div>

        {/* The slider's own hint is under its field already. */}
        {report && !report.live && <RouteNote report={report} />}

        {isFormula(binding) ? (
          <div>
            <span className="block text-ui-xs text-text-muted mb-1">Formula</span>
            <div className="px-3 py-2 rounded border border-border-subtle bg-bg-surface">
              <code className="block font-mono text-text-secondary text-ui-xs break-all">{binding.expression?.source}</code>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="mt-2 min-h-[24px] px-2 rounded text-ui-xs border transition-colors"
                style={{ color: FORMULA_COLOR, borderColor: FORMULA_COLOR }}
                aria-pressed={editing}
              >
                {editing ? 'Close' : 'Edit formula'}
              </button>
              {editing && (
                <div className="relative mt-2">
                  <ExpressionEditor
                    targetPath={binding.target}
                    targetLabel={label}
                    initialSource={binding.expression?.source ?? ''}
                    existingBindingId={binding.id}
                    onClose={() => setEditing(false)}
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <SourceField
            id="binding-edit-source"
            value={sourceKeyOf(binding)}
            onChange={(key) => updateBinding(binding.id, { ...fromSourceKey(key), expression: null })}
          />
        )}
        <TargetField
          id="binding-edit-target"
          value={binding.target}
          onChange={(target) => updateBinding(binding.id, { target })}
        />
        <CombineField
          id="binding-edit-combinator"
          value={binding.combinator}
          onChange={(combinator) => updateBinding(binding.id, { combinator })}
        />
        <AmountField
          id="binding-edit-amount"
          value={binding.amount}
          onChange={(amount) => updateBinding(binding.id, { amount })}
        />
      </div>
    </div>
  );
}
