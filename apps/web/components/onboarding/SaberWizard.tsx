'use client';

// ─── Saber Wizard ───
//
// A guided 4-step flow for new users: saber, kind, color, mood.
// Combines into a fully-formed BladeConfig and loads it into the store.

import { useState, useCallback, useMemo } from 'react';
import { useWholeDesign } from '@/lib/blades';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useBuilder } from '@/stores/builderStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { onThisSaber } from '@/lib/onThisSaber';
import { useModalDialog } from '@/hooks/useModalDialog';
import { ignitionName } from '@/lib/designNames';
import {
  BLADE_LENGTHS as CANONICAL_BLADE_LENGTHS,
  type BladeLengthOption as CanonicalBladeLengthOption,
} from '@/lib/bladeLengths';
import { BladePicker } from '@/components/editor/hardware/BladePicker';
import { BatteryPicker } from '@/components/editor/hardware/BatteryPicker';
import { oldBattery, type SaberBattery } from '@/lib/batteryTypes';
import { stripTypeOf, type BladeChoice } from '@/lib/bladeCatalogue';
import { changeSaber } from '@/lib/changeSaber';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { useHilt } from '@/lib/hilts/choices';
import { ALL_SABERS, describeWay, knownBladeLeds, knownSaber, recommendedWay, setUpSaber, softwareBoard, type SaberId } from '@/lib/saberPaths';
import type { BladeConfig } from '@kyberstation/engine';
import { forLeds, toCss } from '@/lib/ledColor';

interface SaberWizardProps {
  open: boolean;
  onClose: () => void;
}

// ─── Step 1: Hardware (blade length + board) ─────────────────────────

export interface BladeLengthOption {
  inches: number;
  ledCount: number;
  label: string;
}

// Derived from `lib/bladeLengths.ts` (which sources `BLADE_LENGTH_PRESETS`
// from the engine package — the single canonical source of truth).
// Re-exported as a mutable array shape for back-compat with the existing
// `saberWizardOptions.test.ts` import + the wizard's local find/index calls.
export const BLADE_LENGTHS: BladeLengthOption[] = CANONICAL_BLADE_LENGTHS.map(
  (b: CanonicalBladeLengthOption): BladeLengthOption => ({
    inches: b.inches,
    ledCount: b.ledCount,
    label: b.label,
  }),
);

// ─── Step 2: Archetype ───────────────────────────────────────────────

type Archetype = 'jedi' | 'sith' | 'grey' | 'unstable' | 'exotic';

interface ArchetypeOption {
  id: Archetype;
  label: string;
  tagline: string;
  defaultColor: { r: number; g: number; b: number };
  defaultStyle: string;
}

const ARCHETYPES: ArchetypeOption[] = [
  {
    id: 'jedi',
    label: 'Jedi',
    tagline: 'Blue or green, steady and bright.',
    defaultColor: forLeds({ r: 0, g: 140, b: 255 }),
    defaultStyle: 'stable',
  },
  {
    id: 'sith',
    label: 'Sith',
    tagline: 'Deep red, steady and bright.',
    defaultColor: forLeds({ r: 255, g: 0, b: 0 }),
    defaultStyle: 'stable',
  },
  {
    id: 'grey',
    label: 'Grey Jedi',
    tagline: 'Purple, yellow or white, steady and bright.',
    defaultColor: forLeds({ r: 180, g: 0, b: 255 }),
    defaultStyle: 'stable',
  },
  {
    id: 'unstable',
    label: 'Unstable',
    tagline: 'Red that flickers and sputters, like Kylo Ren’s.',
    defaultColor: forLeds({ r: 255, g: 20, b: 0 }),
    defaultStyle: 'unstable',
  },
  {
    id: 'exotic',
    label: 'Exotic',
    tagline: 'White, cyan, orange, magenta or rainbow, with a film look.',
    defaultColor: forLeds({ r: 255, g: 255, b: 255 }),
    defaultStyle: 'rotoscope',
  },
];

// ─── Step 3: Colour swatches (per archetype) ─────────────────────────

const COLOR_SWATCHES: Record<Archetype, Array<{ id: string; label: string; color: { r: number; g: number; b: number } }>> = {
  jedi: [
    { id: 'obi-wan', label: 'Obi-Wan Blue', color: forLeds({ r: 0, g: 140, b: 255 }) },
    { id: 'anakin', label: 'Anakin Blue', color: forLeds({ r: 0, g: 80, b: 255 }) },
    { id: 'qui-gon', label: 'Qui-Gon Green', color: forLeds({ r: 0, g: 220, b: 0 }) },
    { id: 'luke-rotj', label: 'Luke Green', color: forLeds({ r: 0, g: 255, b: 0 }) },
    { id: 'yoda', label: 'Yoda Green', color: forLeds({ r: 80, g: 255, b: 20 }) },
  ],
  sith: [
    { id: 'vader', label: 'Vader Red', color: forLeds({ r: 255, g: 0, b: 0 }) },
    { id: 'maul', label: 'Maul Red', color: forLeds({ r: 255, g: 0, b: 10 }) },
    { id: 'dooku', label: 'Dooku Red', color: forLeds({ r: 200, g: 0, b: 0 }) },
    { id: 'palpatine', label: 'Palpatine Red', color: forLeds({ r: 220, g: 0, b: 0 }) },
  ],
  grey: [
    { id: 'mace', label: 'Mace Purple', color: forLeds({ r: 128, g: 0, b: 255 }) },
    { id: 'rey', label: 'Rey Yellow', color: forLeds({ r: 255, g: 180, b: 0 }) },
    { id: 'ahsoka', label: 'Ahsoka White', color: forLeds({ r: 255, g: 255, b: 255 }) },
    { id: 'revan', label: 'Revan Purple', color: forLeds({ r: 160, g: 0, b: 255 }) },
  ],
  unstable: [
    { id: 'kylo', label: 'Kylo Unstable', color: forLeds({ r: 255, g: 14, b: 0 }) },
    { id: 'inquisitor', label: 'Inquisitor Red', color: forLeds({ r: 255, g: 20, b: 0 }) },
    { id: 'crimson', label: 'Crimson', color: forLeds({ r: 200, g: 10, b: 10 }) },
  ],
  exotic: [
    { id: 'darksaber', label: 'Darksaber White', color: forLeds({ r: 255, g: 255, b: 255 }) },
    { id: 'cal-cyan', label: 'Cal Cyan', color: forLeds({ r: 0, g: 200, b: 255 }) },
    { id: 'cal-orange', label: 'Cal Orange', color: forLeds({ r: 255, g: 90, b: 0 }) },
    { id: 'magenta', label: 'Magenta', color: forLeds({ r: 255, g: 0, b: 180 }) },
    { id: 'rainbow', label: 'Rainbow (Aurora)', color: forLeds({ r: 255, g: 0, b: 128 }) },
  ],
};

// ─── Step 4: Vibe presets (apply effect parameters) ──────────────────

export interface VibeOption {
  id: string;
  label: string;
  desc: string;
  shimmer: number;
  ignitionMs: number;
  retractionMs: number;
  ignition: string;
  retraction: string;
}

export const VIBES: VibeOption[] = [
  {
    id: 'classic',
    label: 'Classic',
    desc: 'Grows from the hilt, as in the films.',
    shimmer: 0.1,
    ignitionMs: 300,
    retractionMs: 800,
    ignition: 'standard',
    retraction: 'standard',
  },
  {
    id: 'aggressive',
    label: 'Aggressive',
    desc: 'Very fast, with a bright spark in front.',
    shimmer: 0.25,
    ignitionMs: 180,
    retractionMs: 450,
    ignition: 'spark',
    retraction: 'fadeout',
  },
  {
    id: 'mystical',
    label: 'Mystical',
    desc: 'Slow, from the middle to both ends.',
    shimmer: 0.15,
    ignitionMs: 600,
    retractionMs: 1200,
    ignition: 'center',
    retraction: 'center',
  },
  {
    id: 'glitchy',
    label: 'Glitchy',
    desc: 'Comes on in jerks, like a damaged saber.',
    shimmer: 0.35,
    ignitionMs: 500,
    retractionMs: 600,
    ignition: 'stutter',
    retraction: 'flickerOut',
  },
];

// ─── Component ───────────────────────────────────────────────────────

export function SaberWizard({ open, onClose }: SaberWizardProps) {
  const loadPreset = useBladeStore((s) => s.loadPreset);
  const currentConfig = useWholeDesign();
  const profiles = useSaberProfileStore((s) => s.profiles);
  const activeProfileId = useSaberProfileStore((s) => s.activeProfileId);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? null;

  // Pre-select hardware defaults from current config + active profile so
  // a user with existing setup sees their values reflected, and a fresh
  // user sees sensible canon defaults (144 LEDs / 36" / Proffie V3).
  const initialSaber = knownSaber(activeProfile);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  // Null until the user says something else than what is already known.
  const [blade, setBlade] = useState<BladeChoice | null>(null);
  const [battery, setBattery] = useState<SaberBattery | null>(null);
  const [saber, setSaber] = useState<SaberId | null>(initialSaber);
  // Tracks whether the user explicitly Continued past the hardware step.
  // Skip leaves this false so apply() won't write ledCount or boardType.
  const [applyHardware, setApplyHardware] = useState(false);
  const [archetype, setArchetype] = useState<Archetype | null>(null);
  const [color, setColor] = useState<{ r: number; g: number; b: number } | null>(null);
  const [vibe, setVibe] = useState<VibeOption | null>(null);

  const reset = useCallback(() => {
    setStep(1);
    setBlade(null);
    setBattery(null);
    setSaber(initialSaber);
    setApplyHardware(false);
    setArchetype(null);
    setColor(null);
    setVibe(null);
  }, [initialSaber]);

  const close = useCallback(() => {
    reset();
    onClose();
  }, [reset, onClose]);

  // A new blade: only what belongs to the saber itself stays. Layers, reactions,
  // phases or code of the blade that was open would change this one.
  const next = useMemo((): BladeConfig => {
    const base = color ?? DEFAULT_CONFIG.baseColor;
    const leds = blade?.leds ?? knownBladeLeds(saber, activeProfile);
    const { ignition, retraction, ignitionMs, retractionMs, shimmer } = vibe ?? VIBES[0]!;
    return {
      ...onThisSaber(DEFAULT_CONFIG, currentConfig),
      name: 'Wizard Saber',
      ...(applyHardware && leds && { ledCount: leds }),
      ...(applyHardware && blade?.blade.strips && { stripType: stripTypeOf(blade.blade.strips) }),
      baseColor: base,
      clashColor: isHotColor(base) ? { r: 255, g: 255, b: 255 } : { r: 255, g: 200, b: 80 },
      lockupColor: { r: 255, g: 200, b: 80 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: ARCHETYPES.find((a) => a.id === archetype)?.defaultStyle ?? 'stable',
      ignition,
      retraction,
      ignitionMs,
      retractionMs,
      shimmer,
    };
  }, [archetype, color, vibe, blade, saber, applyHardware, activeProfile, currentConfig]);

  const apply = useCallback(() => {
    if (!archetype || !color || !vibe) return;
    loadPreset(next);

    if (applyHardware) {
      if (saber) setUpSaber(saber);
      // As on the Hardware page: config.h follows the blade you own.
      if (blade) changeSaber({ blade: blade.blade, ...(blade.leds && { bladeLeds: blade.leds }) });
      if (blade?.look) usePreviewSaberStore.getState().change(blade.look);
      if (battery) changeSaber({ battery });
    }
    close();
  }, [archetype, color, vibe, next, loadPreset, close, applyHardware, blade, battery, saber]);

  // Modal a11y: ESC-to-close, focus trap, initial + restore focus.
  // Hook is always called (rules-of-hooks); it no-ops when `open` is false.
  const { dialogRef } = useModalDialog<HTMLDivElement>({
    isOpen: open,
    onClose: close,
  });

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="saber-wizard-title"
      aria-describedby="saber-wizard-step-label"
      className="fixed inset-0 z-[50] flex items-center justify-center p-4"
      style={{ background: 'rgb(var(--bg-deep) / 0.85)' }}
    >
      <div className="flex max-h-full w-full max-w-[960px] flex-col bg-bg-surface border border-border-light rounded-panel shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle">
          <div>
            <h2 id="saber-wizard-title" className="text-ui-base font-semibold text-text-primary">
              Saber Wizard
            </h2>
            <p id="saber-wizard-step-label" className="text-ui-xs text-text-muted">
              Step {step} of 4 ·{' '}
              {step === 1
                ? 'Your saber'
                : step === 2
                ? 'Kind'
                : step === 3
                ? 'Color'
                : 'Mood'}
            </p>
          </div>
          <button
            onClick={close}
            aria-label="Close wizard"
            className="touch-target text-text-muted hover:text-text-primary px-2 py-1"
          >
            ×
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex gap-1 px-4 pt-3">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className="h-1 flex-1 rounded-full"
              style={{
                background:
                  s <= step
                    ? 'rgb(var(--accent))'
                    : 'var(--border-subtle)',
              }}
            />
          ))}
        </div>

        {step > 1 && <BladeSoFar key={vibe?.id} config={next} />}

        {/* Content */}
        <div className="min-h-[200px] flex-1 overflow-y-auto p-4" data-help="wizard-step">
          {step === 1 && (
            <Step1Hardware
              blade={blade}
              battery={battery}
              saber={saber}
              onBlade={(next) => setBlade((now) => ({ blade: next.blade, leds: next.leds ?? now?.leds, look: { ...now?.look, ...next.look } }))}
              onBattery={setBattery}
              onSaber={setSaber}
              profile={activeProfile}
              config={currentConfig}
            />
          )}

          {step === 2 && (
            <Step2Archetype
              selected={archetype}
              onSelect={(id) => {
                setArchetype(id);
                const archetypeOpt = ARCHETYPES.find((a) => a.id === id);
                if (archetypeOpt) setColor(archetypeOpt.defaultColor);
                setStep(3);
              }}
            />
          )}

          {step === 3 && archetype && (
            <Step3Color
              archetype={archetype}
              selected={color}
              onSelect={(c) => {
                setColor(c);
                setStep(4);
              }}
            />
          )}

          {step === 4 && (
            <Step4Vibe
              selected={vibe}
              onSelect={(v) => {
                setVibe(v);
              }}
            />
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-border-subtle">
          <button
            onClick={() => {
              if (step === 1) {
                // Skip hardware setup — applyHardware stays false so apply()
                // won't touch ledCount or boardType. User can revisit later.
                setStep(2);
              } else {
                setStep((s) => (s === 4 ? 3 : s === 3 ? 2 : 1) as 1 | 2 | 3 | 4);
              }
            }}
            className="touch-target px-3 py-1 text-ui-sm text-text-muted hover:text-text-primary"
          >
            {step === 1 ? 'Skip for now' : '← Back'}
          </button>
          {step === 1 ? (
            <button
              onClick={() => {
                setApplyHardware(true);
                setStep(2);
              }}
              className="touch-target px-4 py-1 rounded text-ui-sm font-medium bg-accent text-bg-deep"
            >
              Continue →
            </button>
          ) : step === 4 ? (
            <button
              onClick={apply}
              disabled={!archetype || !color || !vibe}
              className="touch-target px-4 py-1 rounded text-ui-sm font-medium bg-accent text-bg-deep disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Create saber
            </button>
          ) : (step === 2 ? archetype : color) ? (
            // Something is picked already, so there is a way on without picking it again.
            <button
              onClick={() => {
                setStep(step === 2 ? 3 : 4);
              }}
              className="touch-target px-4 py-1 rounded text-ui-sm font-medium bg-accent text-bg-deep"
            >
              Continue →
            </button>
          ) : (
            <div />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Step components ─────────────────────────────────────────────────

/** The blade as it is picked so far, lighting up and going out. */
function BladeSoFar({ config }: { config: BladeConfig }) {
  const hilt = useHilt(usePreviewSaberStore((s) => s.hilt));
  return (
    <div className="mx-4 mt-3 hidden h-[96px] shrink-0 items-center justify-center overflow-hidden rounded-panel border border-border-subtle bg-black tablet:flex desktop:flex">
      <MiniSaber config={config} hilt={hilt} orientation="horizontal" bladeLength={470} hiltLength={140} dwellMs={3200} ariaLabel="Your blade so far" />
    </div>
  );
}

const pickClass = (selected: boolean) =>
  `touch-target px-3 py-2 rounded-panel border text-ui-sm transition-colors ${
    selected
      ? 'bg-accent-dim border-accent text-accent'
      : 'bg-bg-deep border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
  }`;

function Step1Hardware({
  blade,
  battery,
  saber,
  onBlade,
  onBattery,
  onSaber,
  profile,
  config,
}: {
  blade: BladeChoice | null;
  battery: SaberBattery | null;
  saber: SaberId | null;
  onBlade: (blade: BladeChoice) => void;
  onBattery: (battery: SaberBattery) => void;
  onSaber: (id: SaberId) => void;
  profile: SaberProfile | null;
  config: BladeConfig;
}) {
  const canBuild = useBuilder(softwareBoard(saber, profile));
  const info = saber && describeWay(recommendedWay(saber, profile, canBuild), saber, profile, config, canBuild);
  const choices = knownSaber(profile) === 'mine' ? [{ id: 'mine' as const, name: profile!.name }, ...ALL_SABERS] : ALL_SABERS;
  return (
    <div className="space-y-4">
      <p className="text-ui-sm text-text-muted">
        So the preview and the files fit your saber. No saber yet, or not sure?
        Press &ldquo;Skip for now&rdquo;. You can change this at any time.
      </p>

      <div className="grid items-start gap-6 desktop:grid-cols-2">
      <div className="space-y-5">
      <div role="group" aria-labelledby="wizard-saber">
        <h3 id="wizard-saber" className="mb-2 text-ui-sm font-semibold text-text-primary">
          Which saber do you have?
        </h3>
        <div className="flex flex-wrap gap-2">
          {choices.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSaber(s.id)}
              aria-pressed={s.id === saber}
              {...((saber ? s.id === saber : i === 0) ? { 'data-autofocus': true } : {})}
              className={pickClass(s.id === saber)}
            >
              {s.name}
            </button>
          ))}
        </div>
        {info && (
          <p className="mt-3 text-ui-sm text-text-secondary" aria-live="polite">
            {saber === 'unsure' ? (
              info.about
            ) : (
              <>
                How your blade gets there later: <b className="font-medium text-text-primary">{info.title}</b>. {info.tested?.text}
              </>
            )}
          </p>
        )}
      </div>

      <details>
        <summary className="min-h-[28px] cursor-pointer text-ui-sm font-semibold text-text-primary">Which battery? (for the running time)</summary>
        <div className="mt-2">
          <BatteryPicker battery={battery ?? (profile ? profile.battery : oldBattery())} onPick={onBattery} />
        </div>
      </details>
      </div>

      <div role="group" aria-labelledby="wizard-blade">
        <h3 id="wizard-blade" className="mb-2 text-ui-sm font-semibold text-text-primary">
          Which blade is in it?
        </h3>
        <BladePicker blade={blade ? blade.blade : profile?.blade} leds={blade?.leds ?? knownBladeLeds(saber, profile) ?? config.ledCount} onPick={onBlade} />
      </div>
      </div>

      <p className="text-ui-xs text-text-muted">
        A staff, a crossguard or a crystal chamber that lights up? Set those up afterward: in Advanced, under Your saber, open Hardware.
      </p>
    </div>
  );
}

function Step2Archetype({
  selected,
  onSelect,
}: {
  selected: Archetype | null;
  onSelect: (id: Archetype) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-ui-sm text-text-muted mb-3">
        Pick what kind of saber it is. That chooses a color and a blade style
        to start from. You can change everything afterward.
      </p>
      <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-2">
        {ARCHETYPES.map((a, idx) => (
          <button
            key={a.id}
            onClick={() => onSelect(a.id)}
            // Initial-focus target for keyboard users when the wizard
            // opens. Picked up by `useModalDialog` via [data-autofocus].
            {...(idx === 0 && selected === null ? { 'data-autofocus': true } : {})}
            className={`text-left p-3 rounded-panel border transition-colors ${
              selected === a.id
                ? 'bg-accent-dim border-accent text-accent'
                : 'bg-bg-deep border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
            }`}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-4 h-4 rounded-full border border-white/10 shrink-0"
                style={{
                  backgroundColor: toCss(a.defaultColor),
                }}
              />
              <span className="text-ui-base font-semibold">{a.label}</span>
            </div>
            <p className="text-ui-xs text-text-muted mt-1">{a.tagline}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function Step3Color({
  archetype,
  selected,
  onSelect,
}: {
  archetype: Archetype;
  selected: { r: number; g: number; b: number } | null;
  onSelect: (c: { r: number; g: number; b: number }) => void;
}) {
  const swatches = COLOR_SWATCHES[archetype];
  return (
    <div className="space-y-2">
      <p className="text-ui-sm text-text-muted mb-3">
        Pick a color to start from.
        You can change it later under Color.
      </p>
      <div className="grid grid-cols-2 tablet:grid-cols-3 desktop:grid-cols-5 gap-2">
        {swatches.map((s) => {
          const isSelected =
            selected &&
            selected.r === s.color.r &&
            selected.g === s.color.g &&
            selected.b === s.color.b;
          return (
            <button
              key={s.id}
              onClick={() => onSelect(s.color)}
              aria-pressed={!!isSelected}
              aria-label={s.label}
              className={`flex items-center gap-2 p-2 rounded-panel border transition-colors ${
                isSelected
                  ? 'bg-accent-dim border-accent'
                  : 'bg-bg-deep border-border-subtle hover:border-border-light'
              }`}
            >
              <div
                className="w-8 h-8 rounded-full shrink-0 border border-white/10"
                style={{
                  backgroundColor: toCss(s.color),
                  boxShadow: `0 0 12px ${toCss(s.color, 0.45)}`,
                }}
              />
              <span
                className={`text-ui-sm text-left ${
                  isSelected ? 'text-accent font-medium' : 'text-text-secondary'
                }`}
              >
                {s.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Step4Vibe({
  selected,
  onSelect,
}: {
  selected: VibeOption | null;
  onSelect: (v: VibeOption) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-ui-sm text-text-muted mb-3">
        Pick a mood. It sets how the blade lights up, how fast, and how much
        it shimmers. The new blade takes the place of the one that is open.
        Undo brings that one back.
      </p>
      <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-4 gap-2">
        {VIBES.map((v) => (
          <button
            key={v.id}
            onClick={() => onSelect(v)}
            aria-pressed={selected?.id === v.id}
            aria-label={`${v.label}: ${v.desc}`}
            className={`text-left p-3 rounded-panel border transition-colors ${
              selected?.id === v.id
                ? 'bg-accent-dim border-accent text-accent'
                : 'bg-bg-deep border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
            }`}
          >
            <div className="text-ui-base font-semibold">{v.label}</div>
            <p className="text-ui-xs text-text-muted mt-1">{v.desc}</p>
            <p className="text-ui-xs text-text-muted mt-2">
              {ignitionName(v.ignition)}, {v.ignitionMs} ms, shimmer {Math.round(v.shimmer * 100)}%
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────

function isHotColor(c: { r: number; g: number; b: number }): boolean {
  // "Hot" colours (red/orange) pair better with white clash.
  return c.r > 180 && c.g < 100;
}
