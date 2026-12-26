'use client';

// ─── BladeStyleColumnB — Sidebar A/B v2 Phase 2 ────────────────────────
//
// Deep editor for whichever style is active in Column A. Renders:
//
//   1. Header — style name + 1-line description from the catalog
//   2. Style-specific UI — BladePainter / AirPanel / GradientEditorPanel
//      mounts conditionally on `config.style`, mirroring the legacy
//      StylePanel block-by-block. Behavior must match exactly so users
//      flipping the `useABLayout` flag don't see a regression.
//   3. Style-specific parameters — per-style sliders driven by
//      STYLE_PARAMS in `styleCatalog.ts` (mirrors the legacy table).
//   4. The few sliders people use most on any style. The rest are on the
//      Fine tuning page.
//
// What's deliberately NOT here (per the Phase 2 prompt):
//   - The 4 ColorPickerRows + the 2 conditional ones — color editing now
//     lives in the Color sidebar section (Block 1 already extracted it).
//   - The Hardware (brightness/LED count) collapsible — that lives in
//     the Hardware sidebar section.

import { AIR_STYLE } from '@kyberstation/codegen';
import { useMemo } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { QuickSliders } from '../tuning/QuickSliders';
import { GradientEditorPanel } from '@/lib/gradient';
import { GradientMixer } from '../GradientMixer';
import { BladePainter } from '../BladePainter';
import { AirPanel } from '../AirPanel';
import { CollapsibleSection } from '@/components/shared/CollapsibleSection';
import { GoTo } from '@/components/shared/GoTo';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { ScrubField } from '@/components/shared/ScrubField';
import { BLADE_STYLES, STYLE_PARAMS, type StyleParamDef, getBladeStyle } from './styleCatalog';
import { TryMotion } from './TryMotion';

function StyleParamSlider({
  param,
  value,
  onChange,
}: {
  param: StyleParamDef;
  value: number;
  onChange: (value: number) => void;
}): JSX.Element {
  const decimals = param.step < 1 ? (param.step < 0.1 ? 2 : 1) : 0;
  return (
    <ScrubField
      id={`style-param-${param.key}`}
      label={param.label}
      min={param.min}
      max={param.max}
      step={param.step}
      value={value}
      onChange={onChange}
      format={(v) => v.toFixed(decimals)}
      help={param.help}
      labelClassName="w-36"
      readoutClassName="w-10"
    />
  );
}

export function BladeStyleColumnB(): JSX.Element {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  const activeStyleId = config.style;
  const activeStyle = useMemo(() => getBladeStyle(activeStyleId), [activeStyleId]);

  // The legacy StylePanel keys this table by style id; entries for
  // every style without dedicated params (the 21 "Stable / Pulse / etc."
  // cases) are absent, so STYLE_PARAMS[id] === undefined for those —
  // matching legacy behavior of "no params section rendered".
  const params = STYLE_PARAMS[activeStyleId];

  // Match legacy StylePanel: GradientMixer mounts ONLY for `gradient`,
  // BladePainter for `painted`, AirPanel for `inTheAir`. The
  // existing tests + visual baseline depend on this precise dispatch.
  const showGradientUI = activeStyleId === 'gradient';
  const showPainted = activeStyleId === 'painted';
  const showAir = activeStyleId === AIR_STYLE;

  return (
    <div className="flex flex-col h-full" data-testid="blade-style-column-b">
      {/* Sticky header — name + description of whichever style is active.
          Mirrors the existing MainContent panel-header style for consistency. */}
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-baseline gap-3">
          <h3 className="shrink-0 text-ui-sm text-text-primary">
            {activeStyle?.label ?? activeStyleId}
          </h3>
          {activeStyle && (
            <span className="text-ui-xs text-text-muted">
              {activeStyle.desc}
            </span>
          )}
        </div>
      </header>

      {/* Scrollable body — keeps the deep editor scrolling internally
          without dragging the sticky header along with it. */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        <TryMotion styleId={activeStyleId} />

        {/* Style-specific custom UI (painted / inTheAir / gradient).
            These blocks only render when the active style needs them. */}
        {showPainted && (
          <CollapsibleSection
            title="Blade Painter"
            defaultOpen={true}
            persistKey="BladeStyleColumnB.painted"
            headerAccessory={
              <HelpTooltip about="Blade Painter" text="Put colors where you want them along the blade. They stand still, so this suits blades with bands or a colored tip." />
            }
          >
            <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
              <BladePainter />
            </div>
          </CollapsibleSection>
        )}

        {showAir && (
          <CollapsibleSection
            title="What it writes"
            defaultOpen={true}
            persistKey="BladeStyleColumnB.inTheAir"
            headerAccessory={
              <HelpTooltip about="What it writes" text="For photos with a long exposure, taken in the dark. The blade shows one column of dots after another as you swing, always the one for where it is, and the photo puts them together. Held still, it stays dark." />
            }
          >
            <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
              <AirPanel />
            </div>
          </CollapsibleSection>
        )}

        {/* Style-specific parameters. Only renders when the catalog has
            an entry for this style. Painted and Words in the Air have no sliders:
            their own section above is all there is to set. */}
        {params && !((showPainted || showAir) && params.length === 0) && (
          <CollapsibleSection
            title="Style Parameters"
            defaultOpen={true}
            persistKey="BladeStyleColumnB.style-parameters"
            headerAccessory={
              <HelpTooltip about="Style Parameters" text="Sliders for the style you picked. Another style has other sliders." />
            }
          >
            <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
              {params.map((param) => (
                <StyleParamSlider
                  key={param.key}
                  param={param}
                  value={(config[param.key] as number | undefined) ?? param.defaultValue}
                  onChange={(val) => updateConfig({ [param.key]: val })}
                />
              ))}
              {showGradientUI && (
                <>
                  <GradientEditorPanel persistKey="BladeStyleColumnB.gradient" />
                  <GradientMixer />
                </>
              )}
              {params.length === 0 && !showGradientUI && (
                <p className="text-ui-xs text-text-muted italic px-1 py-0.5">
                  This style has no sliders of its own.
                </p>
              )}
            </div>
          </CollapsibleSection>
        )}

        <CollapsibleSection
          title="For every style"
          defaultOpen={true}
          persistKey="BladeStyleColumnB.every-style"
          headerAccessory={
            <HelpTooltip about="For every style" text="The sliders people use most. They add something to whichever style you pick, and stay when you pick another." />
          }
        >
          <div className="rounded-panel border border-border-subtle bg-bg-surface p-3">
            <QuickSliders />
          </div>
        </CollapsibleSection>

        <p className="text-ui-sm text-text-secondary">
          Every style takes its color from <GoTo section="color" />.
        </p>
      </div>
    </div>
  );
}

// Keep the catalog import surface narrow — re-export only what callers
// (e.g. tests) need to reference the canonical 29-style list.
export { BLADE_STYLES };
