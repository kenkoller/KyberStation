'use client';

// ─── CombatEffectsColumnB — Sidebar A/B v2 Phase 4 ─────────────────────
//
// Deep editor for whichever row is active in Column A. Two render
// branches:
//
//   1. GENERAL row (`COMBAT_EFFECT_GENERAL_ID`) — global effect-related
//      settings: Preon (pre-ignition flash), Dual-Mode Ignition (angle-
//      based ignition switching), and the full effect log. These are
//      inherited from the legacy EffectPanel's global concerns —
//      previously homeless under the A/B layout.
//
//   2. Effect row — what the blade does for that effect:
//      - Header (label, description, sustained/one-shot pill, hotkey)
//      - Trigger button (fires or toggles via props-injected handlers)
//      - The looks to choose from, with their sliders and color
//      - Position, for the effects that store one
//      - Filtered effect log (last few entries of the selected effect)
//
//   3. Swing row (`SWING_ROW_ID`): the looks for swings.

import { useMemo, useCallback } from 'react';
import { chosenLook, EFFECT_LOOKS, type LookEffect } from '@kyberstation/codegen';
import { useBladeStore } from '@/stores/bladeStore';
import { useActiveEffectsStore } from '@/stores/activeEffectsStore';
import { CollapsibleSection } from '@/components/shared/CollapsibleSection';
import { GoTo } from '@/components/shared/GoTo';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { ScrubField } from '@/components/shared/ScrubField';
import { toggleOrTriggerEffect } from '@/lib/effectToggle';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import {
  COMBAT_EFFECTS,
  COMBAT_EFFECT_GENERAL_ID,
  getCombatEffect,
  isEffectRowId,
  SWING_ROW,
  SWING_ROW_ID,
  type CombatEffectRowId,
} from './effectCatalog';
import { LookColor, LookPicker } from './LookPicker';

// ─── Effects with a place of their own ─────────────────────────────────

const POSITIONS: Record<string, { positionKey: string; radiusKey: string; defaultRadius: number; unset: string; help: string }> = {
  blast: {
    positionKey: 'blastPosition', radiusKey: 'blastRadius', defaultRadius: 0.5, unset: 'random',
    help: 'Where shots land: 0% is the hilt, 100% the tip. Until you set it, every shot lands somewhere else.',
  },
  lockup: {
    positionKey: 'lockupPosition', radiusKey: 'lockupRadius', defaultRadius: 0.12, unset: 'not set',
    help: 'Where the other blade touches yours: 0% is the hilt, 100% the tip. Until you set it, the plain lockup covers the whole blade.',
  },
};

const isLookEffect = (id: string): id is LookEffect => id in EFFECT_LOOKS;

// Default base for the dual-mode bezier curve (matches legacy panel).
const DEFAULT_DUAL_THRESHOLD = 0.3;

// ─── Helpers ───────────────────────────────────────────────────────────

function rgbToHex(c: { r: number; g: number; b: number }): string {
  return (
    '#' +
    [c.r, c.g, c.b]
      .map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0'))
      .join('')
  );
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

// ─── Public API ────────────────────────────────────────────────────────

export interface CombatEffectsColumnBProps {
  selectedId: CombatEffectRowId;
  /**
   * Engine handlers, threaded down from WorkbenchLayout via MainContent.
   * Optional — when absent (e.g. tests, off-flag fallback), the trigger
   * button renders disabled with a hint that the engine isn't connected.
   */
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

export function CombatEffectsColumnB({
  selectedId,
  triggerEffect,
  releaseEffect,
}: CombatEffectsColumnBProps): JSX.Element {
  if (selectedId === COMBAT_EFFECT_GENERAL_ID) {
    return <GeneralView />;
  }
  if (selectedId === SWING_ROW_ID) {
    return <SwingView />;
  }
  if (!isEffectRowId(selectedId)) {
    // Defensive — shouldn't be reachable while ColumnA + AB wrapper
    // restrict selection to known ids, but keep the panel empty rather
    // than crashing if a future caller passes an unknown id.
    return (
      <div className="p-4 text-ui-xs text-text-muted italic" data-testid="combat-effects-column-b">
        Unknown effect.
      </div>
    );
  }
  return (
    <EffectView
      effectId={selectedId}
      triggerEffect={triggerEffect}
      releaseEffect={releaseEffect}
    />
  );
}

// ─── GENERAL view — Preon + Dual-Mode + global log ─────────────────────

function GeneralView(): JSX.Element {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const effectLog = useBladeStore((s) => s.effectLog);

  const preonEnabled = (config.preonEnabled as boolean | undefined) ?? false;
  const preonColor =
    (config.preonColor as { r: number; g: number; b: number } | undefined) ??
    config.baseColor;

  return (
    <div className="flex flex-col h-full" data-testid="combat-effects-column-b">
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-baseline gap-3">
          <h3 className="font-mono uppercase text-ui-sm tracking-[0.10em] text-text-primary">
            General
          </h3>
          <span className="text-ui-xs text-text-muted truncate">
            A flash before the ignition, two ignitions in one, and what you played
          </span>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        {/* Preon */}
        <CollapsibleSection
          title="Preon"
          defaultOpen={true}
          persistKey="CombatEffectsColumnB.preon"
          headerAccessory={
            <HelpTooltip
              about="Preon"
              text="A short flash of color before the blade lights up, like something charging. It happens at every ignition."
              proffie="TransitionEffectL<TrConcat<TrInstant, <color>, TrFade<ms>>, EFFECT_PREON>"
            />
          }
        >
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
            <label className="flex items-center gap-2 text-ui-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={preonEnabled}
                onChange={(e) => updateConfig({ preonEnabled: e.target.checked })}
                className="accent-accent"
              />
              Flash before the blade lights up
            </label>

            {preonEnabled && (
              <>
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="general-preon-color"
                    className="text-ui-xs text-text-secondary w-28 shrink-0"
                  >
                    Flash color
                  </label>
                  <input
                    id="general-preon-color"
                    type="color"
                    value={rgbToHex(preonColor)}
                    onChange={(e) => updateConfig({ preonColor: hexToRgb(e.target.value) })}
                    className="w-8 h-6 rounded border border-border-subtle cursor-pointer bg-transparent p-0"
                  />
                  <span className="text-ui-xs text-text-muted">
                    The blade color until you pick one
                  </span>
                </div>

                <ScrubField
                  id="general-preon-ms"
                  label="Flash time"
                  help="How long the flash takes. The blade waits for it before it lights up."
                  min={50}
                  max={2000}
                  step={50}
                  value={(config.preonMs as number | undefined) ?? 300}
                  onChange={(v) => updateConfig({ preonMs: v })}
                  unit="ms"
                  readoutClassName="w-14"
                />
              </>
            )}
          </div>
        </CollapsibleSection>

        {/* Dual-Mode Ignition */}
        <CollapsibleSection
          title="Dual-Mode Ignition"
          defaultOpen={false}
          persistKey="CombatEffectsColumnB.dual-mode"
          headerAccessory={
            <HelpTooltip
              about="Dual-Mode Ignition"
              text="Two ignitions in one preset: point the blade up when you turn it on for one, down for the other. Retraction can do the same."
              proffie="TrSelect<BladeAngle<>, TrWipe<>, TrWipeIn<>>"
            />
          }
        >
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
            <label className="touch-target flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!config.dualModeIgnition}
                onChange={(e) => updateConfig({ dualModeIgnition: e.target.checked })}
                className="w-3 h-3 rounded border-border-subtle accent-accent"
              />
              <span className="text-ui-xs text-text-secondary">
                Another ignition when the blade points down
              </span>
            </label>

            {config.dualModeIgnition && (
              <>
                <ScrubField
                  id="general-dual-angle-threshold"
                  label="Counts as up from"
                  help="Where down ends and up begins. 0% is a level blade, 100% points straight up."
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(
                    (config.ignitionAngleThreshold ?? DEFAULT_DUAL_THRESHOLD) * 100,
                  )}
                  onChange={(v) => updateConfig({ ignitionAngleThreshold: v / 100 })}
                  unit="%"
                  readoutClassName="w-10"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="general-dual-ignition-up"
                      className="text-ui-xs text-text-muted uppercase mb-1 block"
                    >
                      Ignition, pointing up
                    </label>
                    <select
                      id="general-dual-ignition-up"
                      value={config.ignitionUp ?? config.ignition}
                      onChange={(e) => updateConfig({ ignitionUp: e.target.value })}
                      className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                    >
                      {IGNITION_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="general-dual-ignition-down"
                      className="text-ui-xs text-text-muted uppercase mb-1 block"
                    >
                      Ignition, pointing down
                    </label>
                    <select
                      id="general-dual-ignition-down"
                      value={config.ignitionDown ?? config.ignition}
                      onChange={(e) => updateConfig({ ignitionDown: e.target.value })}
                      className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                    >
                      {IGNITION_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="general-dual-retraction-up"
                      className="text-ui-xs text-text-muted uppercase mb-1 block"
                    >
                      Retraction, pointing up
                    </label>
                    <select
                      id="general-dual-retraction-up"
                      value={config.retractionUp ?? config.retraction}
                      onChange={(e) => updateConfig({ retractionUp: e.target.value })}
                      className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                    >
                      {RETRACTION_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="general-dual-retraction-down"
                      className="text-ui-xs text-text-muted uppercase mb-1 block"
                    >
                      Retraction, pointing down
                    </label>
                    <select
                      id="general-dual-retraction-down"
                      value={config.retractionDown ?? config.retraction}
                      onChange={(e) => updateConfig({ retractionDown: e.target.value })}
                      className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                    >
                      {RETRACTION_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>
        </CollapsibleSection>

        {/* Effect log — full, unfiltered */}
        <CollapsibleSection
          title="What you played"
          defaultOpen={false}
          persistKey="CombatEffectsColumnB.log"
          headerAccessory={
            <HelpTooltip about="What you played" text="Every effect you played on the preview since you opened the page, newest first." />
          }
        >
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle max-h-[250px] overflow-y-auto">
            {effectLog.length === 0 ? (
              <p className="text-ui-xs text-text-muted italic">
                Nothing yet. Press Clash or Blast above the blade.
              </p>
            ) : (
              <div className="space-y-1">
                {effectLog.map((entry, i) => (
                  <div
                    key={`${entry}-${i}`}
                    className="text-ui-base font-mono text-text-secondary py-0.5 border-b border-border-subtle last:border-0"
                  >
                    {entry}
                  </div>
                ))}
              </div>
            )}
          </div>
        </CollapsibleSection>

        <p className="px-1 text-ui-sm text-text-secondary">
          How fast and in what way the blade lights up is set in <GoTo section="ignition-retraction" />.
        </p>
      </div>
    </div>
  );
}

// ─── Swing view ────────────────────────────────────────────────────────

function SwingView(): JSX.Element {
  return (
    <div className="flex flex-col h-full" data-testid="combat-effects-column-b">
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="font-mono uppercase text-ui-sm tracking-[0.10em] text-text-primary">{SWING_ROW.label}</h3>
          <span className="text-ui-xs text-text-muted">{SWING_ROW.desc}</span>
        </div>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        <LookPicker effect="swing" />
        <p className="rounded-panel border border-border-subtle bg-bg-surface px-3 py-2 text-ui-xs text-text-secondary">
          Swing brightness and swing color are in Quick Controls, and work together with a look.
        </p>
      </div>
    </div>
  );
}

// ─── Per-effect view — header + trigger + params + filtered log ───────

interface EffectViewProps {
  effectId: string;
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

function EffectView({
  effectId,
  triggerEffect,
  releaseEffect,
}: EffectViewProps): JSX.Element {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const effectLog = useBladeStore((s) => s.effectLog);
  const isHeld = useActiveEffectsStore((s) => s.active.has(effectId));

  const effect = useMemo(() => getCombatEffect(effectId), [effectId]);
  const spatial = POSITIONS[effectId];
  const look = isLookEffect(effectId) ? effectId : null;
  const chosen = look ? chosenLook(config, look) : null;

  const filteredLog = useMemo(() => {
    if (!effect) return [];
    // effectLog entries look like `[12:34:56.7] Clash` — match by suffix.
    const needle = effect.label.toLowerCase();
    return effectLog
      .filter((entry) => entry.toLowerCase().includes(needle))
      .slice(0, 5);
  }, [effectLog, effect]);

  const handleTrigger = useCallback(() => {
    if (!triggerEffect || !releaseEffect) return;
    toggleOrTriggerEffect(effectId, { triggerEffect, releaseEffect });
  }, [effectId, triggerEffect, releaseEffect]);

  if (!effect) {
    return (
      <div className="p-4 text-ui-xs text-text-muted italic" data-testid="combat-effects-column-b">
        Unknown effect.
      </div>
    );
  }

  const handlersConnected = !!(triggerEffect && releaseEffect);
  const triggerLabel = effect.sustained ? (isHeld ? 'End' : 'Start') : 'Play';

  return (
    <div className="flex flex-col h-full" data-testid="combat-effects-column-b">
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-center gap-3 flex-wrap">
          <span
            className="font-mono text-ui-sm leading-none"
            aria-hidden="true"
            style={{
              color:
                effect.category === 'impact'
                  ? 'rgb(var(--status-warn))'
                  : effect.category === 'sustained'
                  ? 'rgb(var(--faction-sith))'
                  : 'rgb(var(--status-magenta))',
            }}
          >
            {effect.glyph}
          </span>
          <h3 className="font-mono uppercase text-ui-sm tracking-[0.10em] text-text-primary">
            {effect.label}
          </h3>
          <span className="text-ui-xs text-text-muted truncate">{effect.desc}</span>
          <span className="text-ui-xs uppercase tracking-wider px-1.5 rounded text-text-muted border border-border-subtle">
            {effect.sustained ? 'until you let go' : 'plays once'}
          </span>
          {effect.shortcut && (
            <kbd
              className="text-ui-xs font-mono text-text-muted bg-bg-deep border border-border-subtle rounded-chrome px-1.5 py-0.5"
              aria-label={`Keyboard shortcut: ${effect.shortcut}`}
            >
              {effect.shortcut}
            </kbd>
          )}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        {/* Trigger button — large primary affordance. Disabled when
            handlers aren't connected (e.g. tests). */}
        <div>
          <button
            type="button"
            onClick={handleTrigger}
            data-help="effect-play"
            disabled={!handlersConnected}
            aria-pressed={effect.sustained ? isHeld : undefined}
            className={[
              'w-full px-3 py-2 rounded-panel border text-ui-sm font-medium transition-colors',
              !handlersConnected
                ? 'bg-bg-surface border-border-subtle text-text-muted cursor-not-allowed'
                : isHeld && effect.sustained
                ? 'bg-bg-surface border-border-light text-text-primary hover:bg-bg-deep'
                : 'bg-accent-dim border-accent-border text-accent hover:bg-accent-dim',
            ].join(' ')}
          >
            {triggerLabel} {effect.label}
            {effect.shortcut && (
              <span className="ml-2 text-text-muted font-mono text-ui-xs">
                ({effect.shortcut})
              </span>
            )}
          </button>
          {!handlersConnected && (
            <p className="mt-1 text-ui-xs text-text-muted italic">
              Use the keyboard or the buttons above the blade.
            </p>
          )}
        </div>

        {look && (
          <CollapsibleSection title="Look" help="effect-look" defaultOpen={true} persistKey={`CombatEffectsColumnB.${effectId}.look`}>
            <LookPicker key={look} effect={look} triggerEffect={triggerEffect} releaseEffect={releaseEffect} />
          </CollapsibleSection>
        )}

        {/* A chosen look has its color among its settings. The plain Force effect shows nothing. */}
        {look && !chosen && look !== 'force' && (
          <CollapsibleSection title="Color" help="effect-color" defaultOpen={true} persistKey={`CombatEffectsColumnB.${effectId}.color`}>
            <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
              <LookColor effect={look} />
            </div>
          </CollapsibleSection>
        )}

        {effectId === 'clash' && (
          <label className="flex items-start gap-2 min-h-6 bg-bg-surface rounded-panel p-2 border border-border-subtle cursor-pointer">
            <input
              type="checkbox"
              checked={config.unstableKylo === true}
              onChange={(e) => updateConfig({ unstableKylo: e.target.checked || undefined })}
              className="w-4 h-4 mt-0.5 shrink-0 accent-accent"
            />
            <span>
              <span className="block text-ui-sm text-text-primary">White-hot clashes</span>
              <span className="block text-ui-xs text-text-secondary">
                Every clash is a longer white flash, for an unstable blade like Kylo Ren&rsquo;s. It covers the clash
                color and most of a chosen look. On the saber too.
              </span>
            </span>
          </label>
        )}

        {/* Spatial position — only for effects that store position on config. */}
        {spatial && !chosen?.noPlace && (
          <CollapsibleSection
            title="Position"
            defaultOpen={true}
            persistKey={`CombatEffectsColumnB.${effectId}.spatial`}
            headerAccessory={
              <HelpTooltip about="Position" text={spatial.help} />
            }
          >
            <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
              <ScrubField
                id={`effect-${effectId}-pos`}
                label="Position"
                min={0}
                max={100}
                step={1}
                value={Math.round(
                  ((config[spatial.positionKey] as number | undefined) ?? 0.5) * 100,
                )}
                onChange={(v) =>
                  updateConfig({
                    [spatial.positionKey]: v / 100,
                    [spatial.radiusKey]:
                      (config[spatial.radiusKey] as number | undefined) ??
                      spatial.defaultRadius,
                  })
                }
                format={() =>
                  typeof config[spatial.positionKey] === 'number'
                    ? `${Math.round(
                        (config[spatial.positionKey] as number) * 100,
                      )}%`
                    : spatial.unset
                }
                inlineAccessory={
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig({
                        [spatial.positionKey]: undefined,
                        [spatial.radiusKey]: undefined,
                      })
                    }
                    title="No fixed position any more"
                    aria-label={`Clear ${effect.label} position`}
                    className="text-ui-xs text-text-muted hover:text-text-primary px-1"
                  >
                    ×
                  </button>
                }
              />
              {!chosen && (
                <ScrubField
                  id={`effect-${effectId}-rad`}
                  label="Size"
                  help="How much of the blade lights up around that place. Set a position first."
                  min={2}
                  max={100}
                  step={1}
                  value={Math.round(
                    ((config[spatial.radiusKey] as number | undefined) ??
                      spatial.defaultRadius) * 100,
                  )}
                  onChange={(v) => updateConfig({ [spatial.radiusKey]: v / 100 })}
                  unit="%"
                  disabled={typeof config[spatial.positionKey] !== 'number'}
                />
              )}
            </div>
          </CollapsibleSection>
        )}

        {/* Filtered effect log — last 5 occurrences of this effect. */}
        <CollapsibleSection
          title="Last times"
          defaultOpen={false}
          persistKey={`CombatEffectsColumnB.${effectId}.recent`}
          headerAccessory={
            <HelpTooltip about="Last times" text="The last five times you played this effect on the preview." />
          }
        >
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle max-h-[180px] overflow-y-auto">
            {filteredLog.length === 0 ? (
              <p className="text-ui-xs text-text-muted italic">
                You haven’t played it yet.
              </p>
            ) : (
              <div className="space-y-1">
                {filteredLog.map((entry, i) => (
                  <div
                    key={`${entry}-${i}`}
                    className="text-ui-base font-mono text-text-secondary py-0.5 border-b border-border-subtle last:border-0"
                  >
                    {entry}
                  </div>
                ))}
              </div>
            )}
          </div>
        </CollapsibleSection>
      </div>
    </div>
  );
}

// Public re-export for the test surface.
export { COMBAT_EFFECTS };
