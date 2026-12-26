'use client';

// ─── Every route on the blade in one list, for narrow screens ───

import { useState } from 'react';
import type { BindingCombinator, SerializedBinding } from '@kyberstation/engine';
import { useBladeStore } from '@/stores/bladeStore';
import { getParameter } from '@/lib/parameterGroups';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { canBoardModulate } from '@/lib/boardProfiles';
import { AddBindingForm } from './AddBindingForm';
import { RecipePicker } from './RecipePicker';
import { ExpressionEditor } from './ExpressionEditor';
import { withoutRoute } from '@/lib/firmwareCost';
import { CostBadge } from '../output/CostBadge';
import { AMOUNT_SAYS, RouteNote, useRouteNotes } from './RouteFields';
import { COMBINE_MODES, driverName, isFormula, sourceColor, sourceKeyOf, sourceSays } from '@/lib/routing';

// Stable empty array reference — passing `[]` as a Zustand selector
// fallback creates a new reference every render and triggers an
// infinite-rerender loop. See commit note in dcd4dd4 / fix commit.
const EMPTY_BINDINGS: readonly SerializedBinding[] = [];

export function BindingList() {
  const boardId = useBoardProfile().boardId;
  const bindings = useBladeStore((s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS);
  const clearAllBindings = useBladeStore((s) => s.clearAllBindings);
  const notes = useRouteNotes(bindings);

  if (!canBoardModulate(boardId)) {
    return null;
  }

  return (
    <div className="space-y-2">
      <RecipePicker />
      <AddBindingForm />

      {bindings.length === 0 ? (
        <p className="py-4 px-3 text-ui-xs text-text-muted text-center leading-relaxed">
          No live sliders yet. A live slider follows something the saber feels or hears.
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between pt-1">
            <span
              className="text-ui-xs text-text-muted"
              aria-live="polite"
            >
              {bindings.length} live slider{bindings.length !== 1 ? 's' : ''}
            </span>
            <button
              type="button"
              onClick={clearAllBindings}
              className="min-h-[24px] text-ui-xs text-text-muted hover:text-red-400 underline transition-colors"
              title="Remove every live slider on this blade"
            >
              Clear all
            </button>
          </div>
          <ul role="list" className="space-y-1">
            {bindings.map((binding) => (
              <li key={binding.id}>
                <BindingRow binding={binding} />
                <div className="flex items-start justify-between gap-2 px-2">
                  <div className="min-w-0 flex-1"><RouteNote report={notes.get(binding.id)} /></div>
                  <CostBadge id={binding.id} without={withoutRoute} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ── Individual binding row ───────────────────────────────────────────

interface BindingRowProps {
  binding: SerializedBinding;
}

function BindingRow({ binding }: BindingRowProps) {
  const removeBinding = useBladeStore((s) => s.removeBinding);
  const updateBinding = useBladeStore((s) => s.updateBinding);
  const toggleBindingBypass = useBladeStore((s) => s.toggleBindingBypass);
  const [isEditing, setIsEditing] = useState(false);

  const isExpression = isFormula(binding);
  const color = sourceColor(binding.source);
  const sourceName = driverName(binding);
  const sourceTitle = isExpression ? binding.expression?.source : sourceSays(sourceKeyOf(binding));

  const paramDesc = getParameter(binding.target);
  const paramLabel = paramDesc?.displayName ?? binding.target;

  const isBypassed = binding.bypassed === true;

  return (
    <div
      className="relative grid gap-2 items-center px-2 py-1.5 rounded border text-ui-xs"
      style={{
        // Columns: source · arrow · target · fx-slot · combinator · amount · bypass · remove
        // The fx-slot is a fixed 28 px column that only renders content
        // for expression-based bindings — bare-source rows leave it empty
        // so column alignment stays consistent across rows.
        gridTemplateColumns:
          'minmax(80px, 120px) 10px minmax(80px, 1fr) 28px 70px 1fr 32px 24px',
        background: isBypassed ? 'rgb(var(--bg-deep) / 0.4)' : 'rgb(var(--bg-surface))',
        borderColor: isBypassed
          ? 'var(--border-subtle)'
          : 'var(--border-subtle)',
        borderStyle: isBypassed ? 'dashed' : 'solid',
        boxShadow: isBypassed ? 'none' : `inset 3px 0 0 ${color}`,
        opacity: isBypassed ? 0.55 : 1,
      }}
    >
      {/* Source modulator label */}
      <span
        className="truncate"
        style={{ color }}
        title={sourceTitle}
      >
        {sourceName}
      </span>

      {/* → arrow */}
      <span
        className="text-center text-text-muted"
        aria-hidden="true"
      >
        →
      </span>

      {/* Target parameter */}
      <span
        className="truncate text-text-secondary"
        title={paramLabel}
      >
        {paramLabel}
      </span>

      {/* fx edit button — only for expression bindings. Bare-source
          rows have nothing to edit here (their source is the modulator
          identity itself), so the slot stays empty. */}
      {isExpression ? (
        <button
          type="button"
          onClick={() => setIsEditing((v) => !v)}
          className="h-6 px-1.5 rounded text-ui-xs font-mono border transition-colors"
          style={
            isEditing
              ? {
                  color: 'rgb(var(--status-magenta))',
                  background: 'rgb(var(--status-magenta) / 0.15)',
                  borderColor: 'rgb(var(--status-magenta))',
                }
              : {
                  color: 'rgb(var(--status-magenta))',
                  background: 'transparent',
                  borderColor: 'rgb(var(--status-magenta) / 0.5)',
                }
          }
          title={isEditing ? 'Close editor' : 'Edit formula'}
          aria-pressed={isEditing}
          aria-label={`${isEditing ? 'Close' : 'Edit'} formula for ${paramLabel}`}
        >
          fx
        </button>
      ) : (
        <span aria-hidden="true" />
      )}

      {/* Combinator dropdown */}
      <select
        value={binding.combinator}
        onChange={(e) =>
          updateBinding(binding.id, {
            combinator: e.target.value as BindingCombinator,
          })
        }
        className="bg-bg-deep border border-border-subtle rounded px-1 py-0.5 min-h-[24px] text-ui-xs cursor-pointer hover:border-border-light focus:outline-none focus:border-accent"
        title={COMBINE_MODES.find((mode) => mode.id === binding.combinator)?.says}
        aria-label="Combine"
      >
        {COMBINE_MODES.map((mode) => (
          <option key={mode.id} value={mode.id}>
            {mode.label}
          </option>
        ))}
      </select>

      {/* Amount */}
      <div className="flex items-center gap-1.5 min-w-0">
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={binding.amount}
          onChange={(e) =>
            updateBinding(binding.id, { amount: parseFloat(e.target.value) })
          }
          className="flex-1 accent-accent"
          aria-label="Amount"
          title={AMOUNT_SAYS}
        />
        <span className="font-mono tabular-nums text-text-muted shrink-0 w-8 text-right">
          {Math.round(binding.amount * 100)}%
        </span>
      </div>

      {/* Bypass toggle */}
      <button
        type="button"
        onClick={() => toggleBindingBypass(binding.id)}
        className="h-6 rounded border flex items-center justify-center text-ui-xs transition-colors"
        style={{
          color: isBypassed ? 'rgb(var(--status-warn))' : 'rgb(var(--text-muted))',
          background: isBypassed ? 'rgb(var(--status-warn) / 0.15)' : 'transparent',
          borderColor: isBypassed
            ? 'rgb(var(--status-warn))'
            : 'var(--border-subtle)',
        }}
        title={isBypassed ? 'Turn this live slider on' : 'Turn this live slider off'}
        aria-pressed={!isBypassed}
        aria-label="Live slider on"
      >
        {isBypassed ? 'Off' : 'On'}
      </button>

      {/* Remove */}
      <button
        type="button"
        onClick={() => removeBinding(binding.id)}
        className="w-6 h-6 text-text-muted hover:text-red-400 transition-colors text-ui-sm"
        title="Remove this live slider"
        aria-label="Remove this live slider"
      >
        ×
      </button>

      {/* Expression editor popover — appears below the row when fx is
          active. The wrapper is a 0-height absolute strip pinned to
          the row's bottom edge; ExpressionEditor itself is `absolute`
          internally, so it lands at the top-left of this wrapper plus
          its own `mt-1` gap. updateBinding is wired through the
          editor's `existingBindingId` path so combinator/amount/bypass
          stay intact across edits. */}
      {isEditing && isExpression && (
        <div
          className="absolute left-0 right-0"
          style={{ top: '100%', zIndex: 50 }}
        >
          <ExpressionEditor
            targetPath={binding.target}
            targetLabel={paramLabel}
            initialSource={binding.expression?.source ?? ''}
            existingBindingId={binding.id}
            onClose={() => setIsEditing(false)}
          />
        </div>
      )}
    </div>
  );
}
