'use client';

// ─── IgnitionRetractionColumnB — Sidebar A/B v2 Phase 3 ───────────────
//
// Deep editor for whichever animation is active in Column A. The
// active animation depends on which tab is selected in A — when the
// Ignition tab is active, this column edits `config.ignition` /
// `config.ignitionMs` / `config.ignitionEasing` / `config.ignitionCurve`;
// when the Retraction tab is active, the same UI edits the retraction
// counterparts.
//
// Per `docs/SIDEBAR_AB_LAYOUT_v2_DESIGN.md` §4.3:
//   - Header: animation name + 1-line description
//   - Speed slider (ignitionMs OR retractionMs depending on tab)
//   - Pace (`Pace.tsx`), with the handles of 'custom-curve'

import { useBladeStore } from '@/stores/bladeStore';
import { GoTo } from '@/components/shared/GoTo';
import { ScrubField } from '@/components/shared/ScrubField';
import {
  IGNITION_STYLES,
  RETRACTION_STYLES,
  type TransitionStyle,
} from '@/lib/transitionCatalogs';
import type { IgnitionRetractionTab } from './tabState';
import { BUILT } from '@kyberstation/codegen';
import { MatchSound } from './MatchSound';
import { Pace } from './Pace';
import { PlayButtons } from './PlayButtons';
import { StepBuilder } from './StepBuilder';
import { TimeHint } from './TimeHint';

export interface IgnitionRetractionColumnBProps {
  activeTab: IgnitionRetractionTab;
}

function findStyle(
  catalog: ReadonlyArray<TransitionStyle>,
  id: string,
): TransitionStyle | undefined {
  return catalog.find((s) => s.id === id);
}

export function IgnitionRetractionColumnB({
  activeTab,
}: IgnitionRetractionColumnBProps): JSX.Element {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  const isIgnition = activeTab === 'ignition';
  const catalog = isIgnition ? IGNITION_STYLES : RETRACTION_STYLES;
  const activeStyleId = isIgnition ? config.ignition : config.retraction;
  const activeStyle = findStyle(catalog, activeStyleId);

  // Speed slider config: ignition 100-2000 ms, retraction 100-3000 ms.
  // Defaults match the legacy panel (ignitionMs=300 / retractionMs=500).
  const speedKey = isIgnition ? 'ignitionMs' : 'retractionMs';
  const speedMin = 100;
  const speedMax = isIgnition ? 2000 : 3000;
  const speedDefault = isIgnition ? 300 : 500;
  const currentSpeed = (config[speedKey] as number | undefined) ?? speedDefault;

  return (
    <div className="flex flex-col h-full" data-testid="ignition-retraction-column-b">
      {/* Sticky header — animation name + description. */}
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-baseline gap-3">
          <span className="font-mono uppercase text-ui-xs tracking-[0.10em] text-text-muted">
            {isIgnition ? 'Ignition' : 'Retraction'}
          </span>
          <h3 className="font-mono uppercase text-ui-sm tracking-[0.10em] text-text-primary">
            {activeStyle?.label ?? activeStyleId}
          </h3>
          {activeStyle && (
            <span className="text-ui-xs text-text-muted truncate">
              {activeStyle.desc}
            </span>
          )}
        </div>
      </header>

      {/* Scrolling body. */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        <PlayButtons />
        {activeStyle?.onSaber && (
          <p role="note" className="rounded-panel border border-border-subtle bg-bg-surface p-3 text-ui-sm text-text-secondary">
            Only the preview looks like this. On your saber it is {activeStyle.onSaber}, because ProffieOS has no{' '}
            {isIgnition ? 'ignition' : 'retraction'} of this kind. The newer ones, from{' '}
            {isIgnition ? 'Gravity' : 'Last Gasp'} on, are drawn by the code your saber gets.
          </p>
        )}

        {/* Speed slider — depends on the active tab. */}
        <div className="rounded-panel border border-border-subtle bg-bg-surface p-3">
          <ScrubField
            label={isIgnition ? 'Ignition time' : 'Retraction time'}
            help={
              isIgnition
                ? 'How long the blade takes to light up. 300 ms is quick. Ignitions with a lot going on need a second or more to show.'
                : 'How long the blade takes to go out. 500 ms is quick, a second or more feels heavy.'
            }
            proffie={isIgnition ? 'InOutTrL<TrWipe<300>, …>' : 'InOutTrL<…, TrWipeIn<500>>'}
            min={speedMin}
            max={speedMax}
            step={50}
            value={currentSpeed}
            unit=" ms"
            onChange={(ms) => updateConfig({ [speedKey]: ms })}
            labelClassName="w-32 sm:w-36 text-ui-sm text-text-secondary"
            readoutClassName="w-20 text-right"
          />
          <TimeHint style={activeStyle} ms={currentSpeed} onUse={(ms) => updateConfig({ [speedKey]: ms })} />
        </div>

        {activeStyleId === BUILT && <StepBuilder key={activeTab} direction={activeTab} />}

        <Pace direction={activeTab} />

        <MatchSound />

        <p className="text-ui-sm text-text-secondary">
          On <GoTo section="combat-effects" /> you can add a glow before the ignition (Preon), and use another ignition when
          you hold the blade up or down (Dual-Mode Ignition).
        </p>
      </div>
    </div>
  );
}
