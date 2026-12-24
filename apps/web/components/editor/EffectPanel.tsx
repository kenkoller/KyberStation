'use client';
// Note: ignition + retraction MGPs + ms timing sliders are owned by
// IgnitionRetractionPanel (sidebar → Design → Ignition & Retraction).
// Per docs/SIDEBAR_IA_AUDIT_2026-04-27.md §6 dedup, EffectPanel was the
// duplicate mount point and dropped them. The unique-to-this-panel
// concerns (Preon, Dual-Mode Ignition) STAY here for now — they'll move to IgnitionRetractionPanel
// in a follow-up PR once the deeper concerns there are reorganized.
import { useState } from 'react';
import type { LookEffect } from '@kyberstation/codegen';
import type { EffectHandlers } from '@/hooks/useLookTryout';
import { useBladeStore } from '@/stores/bladeStore';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { CollapsibleSection } from '@/components/shared/CollapsibleSection';
import { ScrubField } from '@/components/shared/ScrubField';
import { COMBAT_EFFECTS, SWING_ROW } from './combat-effects/effectCatalog';
import { LookPicker } from './combat-effects/LookPicker';
import { Pick } from './composition/parts';
import { Pace } from './ignition-retraction/Pace';
// IGNITION_STYLES + RETRACTION_STYLES still needed for the Dual-Mode
// Ignition dropdowns below — those are unique to this
// panel and not duplicated in IgnitionRetractionPanel.
import {
  IGNITION_STYLES,
  RETRACTION_STYLES,
} from '@/lib/transitionCatalogs';

const LOOK_NAMES: ReadonlyArray<{ id: LookEffect; label: string }> = [
  ...COMBAT_EFFECTS.map((e) => ({ id: e.id as LookEffect, label: e.label })),
  { id: SWING_ROW.id, label: SWING_ROW.label },
];

export function EffectPanel(effects: EffectHandlers) {
  const [lookFor, setLookFor] = useState<LookEffect>('clash');
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const effectLog = useBladeStore((s) => s.effectLog);

  return (
    <div className="space-y-2">
      <CollapsibleSection title="Looks" defaultOpen={true} persistKey="EffectPanel.looks">
        <div className="space-y-2">
          <Pick label="Effect" help={null} value={lookFor} options={LOOK_NAMES} onPick={setLookFor} />
          <LookPicker key={lookFor} effect={lookFor} {...effects} />
        </div>
      </CollapsibleSection>

      {/* Spatial effects — fine-tune the positions set via canvas Edit Mode */}
      <CollapsibleSection
        title="Spatial Effects"
        defaultOpen={false}
        persistKey="EffectPanel.spatial"
        headerAccessory={
          <HelpTooltip
            about="Spatial Effects"
            text="Positions for lockup and blast effects along the blade. Easier to set by clicking the blade in Edit Mode; these sliders let you dial in exact values."
          />
        }
      >
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
          {/* Lockup position */}
          <ScrubField
            id="lockup-pos"
            label="Lockup pos"
            min={0} max={100} step={1}
            value={Math.round(((config.lockupPosition as number | undefined) ?? 0.5) * 100)}
            onChange={(v) =>
              updateConfig({
                lockupPosition: v / 100,
                lockupRadius: (config.lockupRadius as number | undefined) ?? 0.12,
              })
            }
            format={() =>
              typeof config.lockupPosition === 'number'
                ? `${Math.round(config.lockupPosition * 100)}%`
                : 'none'
            }
            inlineAccessory={
              <button
                onClick={() => updateConfig({ lockupPosition: undefined, lockupRadius: undefined })}
                title="Clear lockup position (falls back to runtime default)"
                aria-label="Clear lockup position"
                className="text-ui-xs text-text-muted hover:text-text-primary px-1"
              >
                ×
              </button>
            }
          />
          {/* Lockup radius */}
          <ScrubField
            id="lockup-rad"
            label="Lockup radius"
            min={2} max={40} step={1}
            value={Math.round(((config.lockupRadius as number | undefined) ?? 0.12) * 100)}
            onChange={(v) => updateConfig({ lockupRadius: v / 100 })}
            unit="%"
            disabled={typeof config.lockupPosition !== 'number'}
          />

          {/* Blast position */}
          <ScrubField
            id="blast-pos"
            label="Blast pos"
            min={0} max={100} step={1}
            value={Math.round(((config.blastPosition as number | undefined) ?? 0.5) * 100)}
            onChange={(v) => updateConfig({ blastPosition: v / 100 })}
            format={() =>
              typeof config.blastPosition === 'number'
                ? `${Math.round(config.blastPosition * 100)}%`
                : 'none'
            }
            className="gap-3 pt-1 border-t border-border-subtle/50"
            inlineAccessory={
              <button
                onClick={() => updateConfig({ blastPosition: undefined, blastRadius: undefined })}
                title="Clear blast position (random default)"
                aria-label="Clear blast position"
                className="text-ui-xs text-text-muted hover:text-text-primary px-1"
              >
                ×
              </button>
            }
          />
          {/* Blast radius */}
          <ScrubField
            id="blast-rad"
            label="Blast radius"
            min={10} max={100} step={5}
            value={Math.round(((config.blastRadius as number | undefined) ?? 0.5) * 100)}
            onChange={(v) => updateConfig({ blastRadius: v / 100 })}
            unit="%"
            disabled={typeof config.blastPosition !== 'number'}
          />
        </div>
      </CollapsibleSection>

      {/* Preon (ProffieOS 7+) */}
      <CollapsibleSection
        title="Preon"
        defaultOpen={false}
        persistKey="EffectPanel.preon"
        headerAccessory={
          <HelpTooltip
            about="Preon"
            text="A short flash of color before the blade lights up, like something charging. Needs ProffieOS 7."
            proffie="TransitionEffectL<TrConcat<TrInstant, <color>, TrFade<ms>>, EFFECT_PREON>"
          />
        }
      >
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
          <label className="flex items-center gap-2 text-ui-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={(config.preonEnabled as boolean | undefined) ?? false}
              onChange={(e) => updateConfig({ preonEnabled: e.target.checked })}
              className="accent-accent"
            />
            Enable pre-ignition flash
          </label>

          {(config.preonEnabled as boolean | undefined) && (
            <>
              <div className="flex items-center gap-3">
                <label htmlFor="preon-color" className="text-ui-xs text-text-secondary w-28 shrink-0">
                  Flash color
                </label>
                <input
                  id="preon-color"
                  type="color"
                  value={(() => {
                    const c = (config.preonColor as { r: number; g: number; b: number } | undefined) ?? config.baseColor;
                    return (
                      '#' +
                      [c.r, c.g, c.b]
                        .map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0'))
                        .join('')
                    );
                  })()}
                  onChange={(e) => {
                    const hex = e.target.value;
                    updateConfig({
                      preonColor: {
                        r: parseInt(hex.slice(1, 3), 16),
                        g: parseInt(hex.slice(3, 5), 16),
                        b: parseInt(hex.slice(5, 7), 16),
                      },
                    });
                  }}
                  className="w-8 h-6 rounded border border-border-subtle cursor-pointer bg-transparent p-0"
                />
                <span className="text-ui-xs text-text-muted">
                  Uses the base color until you pick one
                </span>
              </div>

              <ScrubField
                id="preon-ms"
                label="Duration"
                min={50} max={2000} step={50}
                value={(config.preonMs as number | undefined) ?? 300}
                onChange={(v) => updateConfig({ preonMs: v })}
                unit="ms"
                readoutClassName="w-14"
              />
            </>
          )}
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Pace" defaultOpen={false} persistKey="EffectPanel.easing">
        <div className="space-y-2">
          <Pace direction="ignition" />
          <Pace direction="retraction" />
        </div>
      </CollapsibleSection>

      {/* Dual-Mode Ignition */}
      <CollapsibleSection
        title="Dual-Mode Ignition"
        defaultOpen={false}
        persistKey="EffectPanel.dual-mode"
        headerAccessory={
          <HelpTooltip about="Dual-Mode Ignition" text="When enabled, blade angle selects between two different ignition/retraction animations. Tilt up for one, tilt down for another. See also: Motion Simulation panel to test angle values." proffie="TrSelect<BladeAngle<>, TrWipe<>, TrWipeIn<>>" />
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
            <span className="text-ui-xs text-text-secondary">Enable angle-based ignition switching</span>
          </label>

          {config.dualModeIgnition && (
            <>
              <ScrubField
                id="dual-angle-threshold"
                label="Angle Threshold"
                min={0} max={100} step={5}
                value={Math.round((config.ignitionAngleThreshold ?? 0.3) * 100)}
                onChange={(v) => updateConfig({ ignitionAngleThreshold: v / 100 })}
                unit="%"
                readoutClassName="w-10"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dual-ignition-up" className="text-ui-xs text-text-muted uppercase mb-1 block">Ignition Up</label>
                  <select
                    id="dual-ignition-up"
                    value={config.ignitionUp ?? config.ignition}
                    onChange={(e) => updateConfig({ ignitionUp: e.target.value })}
                    className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                  >
                    {IGNITION_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dual-ignition-down" className="text-ui-xs text-text-muted uppercase mb-1 block">Ignition Down</label>
                  <select
                    id="dual-ignition-down"
                    value={config.ignitionDown ?? config.ignition}
                    onChange={(e) => updateConfig({ ignitionDown: e.target.value })}
                    className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                  >
                    {IGNITION_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dual-retraction-up" className="text-ui-xs text-text-muted uppercase mb-1 block">Retraction Up</label>
                  <select
                    id="dual-retraction-up"
                    value={config.retractionUp ?? config.retraction}
                    onChange={(e) => updateConfig({ retractionUp: e.target.value })}
                    className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                  >
                    {RETRACTION_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dual-retraction-down" className="text-ui-xs text-text-muted uppercase mb-1 block">Retraction Down</label>
                  <select
                    id="dual-retraction-down"
                    value={config.retractionDown ?? config.retraction}
                    onChange={(e) => updateConfig({ retractionDown: e.target.value })}
                    className="touch-target w-full bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary"
                  >
                    {RETRACTION_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      </CollapsibleSection>

      {/* Effect log */}
      <CollapsibleSection
        title="Effect Log"
        defaultOpen={false}
        persistKey="EffectPanel.effect-log"
        headerAccessory={
          <HelpTooltip about="Effect Log" text="Chronological record of triggered effects during this session. Use keyboard shortcuts or toolbar buttons to trigger effects." />
        }
      >
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle max-h-[250px] overflow-y-auto">
          {effectLog.length === 0 ? (
            <p className="text-ui-xs text-text-muted italic">
              No effects triggered yet. Use keyboard shortcuts or buttons to trigger effects.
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

      {/* Keyboard shortcuts */}
      <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
        <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-1.5">
          Keyboard Shortcuts
        </h4>
        <div className="grid grid-cols-2 gap-1 text-ui-sm">
          <span className="text-text-muted">SPACE</span>
          <span className="text-text-secondary">Ignite/Retract</span>
          <span className="text-text-muted">C</span>
          <span className="text-text-secondary">Clash</span>
          <span className="text-text-muted">L</span>
          <span className="text-text-secondary">Lockup</span>
          <span className="text-text-muted">B</span>
          <span className="text-text-secondary">Blast</span>
          <span className="text-text-muted">D</span>
          <span className="text-text-secondary">Drag</span>
          <span className="text-text-muted">M</span>
          <span className="text-text-secondary">Melt</span>
          <span className="text-text-muted">N</span>
          <span className="text-text-secondary">Lightning</span>
          <span className="text-text-muted">S</span>
          <span className="text-text-secondary">Stab</span>
          <span className="text-text-muted">F</span>
          <span className="text-text-secondary">Force</span>
        </div>
      </div>
    </div>
  );
}
