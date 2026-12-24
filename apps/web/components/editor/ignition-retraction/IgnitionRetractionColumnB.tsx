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
import { HelpTooltip } from '@/components/shared/HelpTooltip';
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

        {/* Speed slider — depends on the active tab. */}
        <div>
          <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-1.5 flex items-center gap-1">
            {isIgnition ? 'Ignition Speed' : 'Retraction Speed'}
            <HelpTooltip
              text={
                isIgnition
                  ? 'How long the blade takes to extend on ignite. Lower = snappier; higher = more cinematic.'
                  : 'How long the blade takes to retract on power-off. Lower = snappier; higher = lingering.'
              }
              proffie={isIgnition ? 'InOutTrL<TrWipe<300>>' : 'InOutTrL<TrWipe<500>>'}
            />
          </h4>
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
            <div className="flex items-center gap-2">
              <span className="text-ui-xs text-text-muted w-24 shrink-0">
                {isIgnition ? 'Speed' : 'Speed'}
              </span>
              <input
                type="range"
                min={speedMin}
                max={speedMax}
                step={50}
                value={currentSpeed}
                onChange={(e) => updateConfig({ [speedKey]: Number(e.target.value) })}
                aria-label={`${isIgnition ? 'Ignition' : 'Retraction'} speed in milliseconds`}
                className="flex-1"
              />
              <span className="text-ui-xs text-text-muted font-mono w-14 text-right">
                {currentSpeed}ms
              </span>
            </div>
            <TimeHint style={activeStyle} ms={currentSpeed} onUse={(ms) => updateConfig({ [speedKey]: ms })} />
          </div>
        </div>

        {activeStyleId === BUILT && <StepBuilder key={activeTab} direction={activeTab} />}

        <Pace direction={activeTab} />

        <MatchSound />

        {/* Pointer to where related controls live. Mirrors the
            BladeStyleColumnB pattern — one info card so users don't
            search for missing controls. */}
        <div
          className="rounded-panel border border-border-subtle bg-bg-surface px-3 py-2 text-ui-xs text-text-muted"
          aria-label="Related sections"
        >
          <p className="leading-relaxed">
            Effect-specific options (Preon, Dual-Mode Ignition, spatial
            placement) live in{' '}
            <span className="text-text-secondary">Combat Effects</span>.
            For wider blade-style timing, see{' '}
            <span className="text-text-secondary">Blade Style</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
