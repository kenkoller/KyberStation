'use client';

// ─── ColorPanel — unified color + gradient editor ────────────────────────────
//
// v0.14.0 left-rail overhaul (2026-04-24): the former GradientBuilder panel
// has been merged into ColorPanel. Picking a color and editing a gradient are
// the same conceptual job ("decide what color the blade is") — they live in
// one place now.
//
// Top-to-bottom flow:
//   1. CHANNEL selector — 4 buttons [Base · Clash · Lockup · Blast]. The
//      active channel determines what's being edited below.
//   2. Color preview swatch (as the blade shows it),
//      hex input, and RGB/HSL readouts.
//   3. HSL sliders (Hue · Saturation · Lightness).
//   4. Visual divider labelled "─── GRADIENT (base channel only) ───".
//   5. Gradient region — Linear/Smooth/Step interpolation picker, stops bar
//      with click-to-add, drag-to-reposition, Delete-to-remove. Only renders
//      when the active channel is "Base" (clash/lockup/blast are typically
//      solid colors and have no gradient editor).
//   6. RGB sliders, Color Harmony, Canon Presets, and Auto-Suggest are kept
//      from the previous ColorPanel — they apply to whichever channel is
//      currently active.
//
// Both halves are views over the same `bladeStore` — gradient stops live in
// `config.gradientStops`, gradient mode in `config.gradientInterpolation`,
// channel colors in `config.{baseColor|clashColor|lockupColor|blastColor}`.
// No state duplication.

import { useState, useCallback, useRef, useEffect } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import type { HarmonyType } from '@kyberstation/engine';
import { ledColorName } from '@/lib/saberColorNames';
import { useDragToScrub } from '@/hooks/useDragToScrub';
import { GradientEditor } from '@/lib/gradient';
import { fromHex, toHex } from '@/lib/ledColor';
import { COLOR_PRESETS, type ColorPreset } from './color/colorCatalog';
import { harmonyOf, hueOf, suggestClashColor, suggestLockupColor, useLedHsl } from '@/lib/ledHsl';

// ─── Blender-style drag-to-scrub label ───
// Thin wrapper over the shared `useDragToScrub` hook. The curve, modifier
// behaviour, and haptic zone logic live in `@/lib/severanceDragCurve` +
// `@/hooks/useDragToScrub` so every editor panel shares the exact same
// tactile "feels right" scrub. Keeps the native `<input type="range">` for
// keyboard + screen reader users so we don't regress accessibility.

function ScrubLabel({
  htmlFor,
  text,
  value,
  min,
  max,
  step = 1,
  onScrub,
  className = '',
}: {
  htmlFor: string;
  text: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onScrub: (next: number) => void;
  className?: string;
}) {
  const pointerHandlers = useDragToScrub<HTMLLabelElement>({
    value,
    min,
    max,
    step,
    onScrub,
  });

  return (
    <label
      htmlFor={htmlFor}
      title={`Drag to scrub (Shift 10×, Alt 0.1×). Click input to type.`}
      {...pointerHandlers}
      className={`font-mono cursor-ew-resize select-none touch-none ${className}`}
      style={{ touchAction: 'none' }}
    >
      {text}
    </label>
  );
}

// ─── Color channel registry ───
//
// v0.14.0: trimmed to the 4 primary channels. The former drag/melt/lightning
// channels were rarely customised; they fall back to clash by default in
// codegen, so dropping them from the picker is non-destructive — bindings
// in `config.dragColor` etc. are still persisted by `bladeStore.setColor`
// when set programmatically.

const COLOR_CHANNELS: Array<{ key: string; label: string; description: string }> = [
  { key: 'baseColor', label: 'Base', description: 'Primary blade color' },
  { key: 'clashColor', label: 'Clash', description: 'Flash on impact' },
  { key: 'lockupColor', label: 'Lockup', description: 'Sustained blade lock' },
  { key: 'blastColor', label: 'Blast', description: 'Blaster deflection' },
];

/**
 * Channels that show the gradient editor. Per the v0.14.0 brief, only the
 * base channel gets a gradient — clash/lockup/blast are typically solid
 * colors driven by hardware-fidelity `Rgb<>` templates in ProffieOS, not
 * gradients. Exported for the merged-panel tests.
 */
export const GRADIENT_ENABLED_CHANNELS: ReadonlyArray<string> = ['baseColor'];

/** Whether the active channel should render the inline gradient region. */
export function shouldShowGradient(activeChannel: string): boolean {
  return GRADIENT_ENABLED_CHANNELS.includes(activeChannel);
}

// ─── Component ───

export function ColorPanel() {
  const config = useBladeStore((s) => s.config);
  const setColor = useBladeStore((s) => s.setColor);
  const activeChannel = useUIStore((s) => s.activeColorChannel);
  const setActiveChannel = useUIStore((s) => s.setActiveColorChannel);
  const [presetFilter, setPresetFilter] = useState<string>('all');

  const [hexInput, setHexInput] = useState('');
  const [hexFocused, setHexFocused] = useState(false);

  // Coerce non-canonical channels (e.g. legacy `dragColor` left over from
  // pre-v0.14.0 sessions) back to baseColor so the picker stays responsive.
  const isCanonicalChannel = COLOR_CHANNELS.some((c) => c.key === activeChannel);
  const effectiveChannel = isCanonicalChannel ? activeChannel : 'baseColor';

  const activeColor = (config as Record<string, unknown>)[effectiveChannel] as
    | { r: number; g: number; b: number }
    | undefined
    ?? { r: 128, g: 128, b: 128 };
  const [hsl, handleHSLChange] = useLedHsl(activeColor, useCallback((c) => setColor(effectiveChannel, c), [effectiveChannel, setColor]));
  const currentHex = toHex(activeColor).toUpperCase();

  // Sync hex input when color changes externally (slider, preset, etc.)
  useEffect(() => {
    if (!hexFocused) {
      setHexInput(currentHex);
    }
  }, [currentHex, hexFocused]);

  const handleHexSubmit = useCallback((value: string) => {
    const cleaned = value.trim().replace(/^#?/, '#');
    if (/^#[a-fA-F0-9]{6}$/.test(cleaned)) {
      const rgb = fromHex(cleaned);
      setColor(effectiveChannel, rgb);
      if (effectiveChannel === 'baseColor') {
        setColor('clashColor', suggestClashColor(rgb));
        setColor('lockupColor', suggestLockupColor());
      }
    }
  }, [effectiveChannel, setColor]);

  const handleRGBChange = useCallback((field: 'r' | 'g' | 'b', value: number) => {
    const newColor = { ...activeColor, [field]: value };
    setColor(effectiveChannel, newColor);
  }, [activeColor, effectiveChannel, setColor]);

  const handlePresetClick = useCallback((preset: ColorPreset) => {
    setColor(effectiveChannel, preset.color);
    // Auto-suggest complementary clash/lockup when base color changes
    if (effectiveChannel === 'baseColor') {
      setColor('clashColor', suggestClashColor(preset.color));
      setColor('lockupColor', suggestLockupColor());
    }
  }, [effectiveChannel, setColor]);

  const filteredPresets = presetFilter === 'all'
    ? COLOR_PRESETS
    : COLOR_PRESETS.filter(p => p.category === presetFilter);

  const showGradient = shouldShowGradient(effectiveChannel);

  return (
    <div className="space-y-2">
      {/* ── Channel selector ── */}
      <div>
        <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
          Channel
          <HelpTooltip about="Channel" text="Pick the color to edit. Base is the blade itself, Clash flashes when blades hit, Lockup glows while they press together, Blast marks a blocked shot. Only Base can be a gradient." proffie="Rgb<r,g,b> / RgbArg<>" />
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {COLOR_CHANNELS.map((ch) => {
            const color = (config as Record<string, unknown>)[ch.key] as { r: number; g: number; b: number } | undefined;
            const isActive = effectiveChannel === ch.key;
            const displayColor = color ?? { r: 128, g: 128, b: 128 };
            return (
              <button
                key={ch.key}
                onClick={() => setActiveChannel(ch.key)}
                className={`touch-target flex items-center gap-1.5 px-2 py-1 rounded text-ui-sm border transition-colors ${
                  isActive
                    ? 'border-accent bg-accent-dim text-accent'
                    : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light'
                }`}
                title={ch.description}
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                  style={{ backgroundColor: toHex(displayColor) }}
                />
                {ch.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Color preview + hex input ── */}
      <div className="flex items-center gap-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
        <div
          role="img"
          className="h-14 w-14 shrink-0 rounded border border-white/10"
          style={{ backgroundColor: toHex(activeColor) }}
          aria-label={ledColorName(activeColor)}
        />
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={toHex(activeColor)}
              onChange={(e) => {
                const rgb = fromHex(e.target.value);
                setColor(effectiveChannel, rgb);
              }}
              aria-label={`Pick color for ${effectiveChannel}`}
              className="touch-target w-6 h-6 rounded cursor-pointer border border-border-subtle bg-transparent"
            />
            <input
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value.toUpperCase())}
              onFocus={() => setHexFocused(true)}
              onBlur={(e) => {
                setHexFocused(false);
                handleHexSubmit(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleHexSubmit(hexInput);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              maxLength={7}
              spellCheck={false}
              aria-label={`Hex color for ${effectiveChannel}`}
              className="w-20 min-h-6 px-1.5 py-0.5 rounded text-ui-xs font-mono bg-bg-deep border border-border-subtle text-text-secondary focus:border-accent focus:text-accent focus:outline-none transition-colors"
            />
          </div>
          <div className="text-ui-sm text-accent italic leading-tight">
            {ledColorName(activeColor)}
          </div>
          <div className="text-ui-sm text-text-muted font-mono">
            Rgb&lt;{activeColor.r},{activeColor.g},{activeColor.b}&gt;
          </div>
          <div className="text-ui-sm text-text-muted font-mono">
            HSL({Math.round(hsl.h)}, {Math.round(hsl.s)}%, {Math.round(hsl.l)}%)
          </div>
        </div>
      </div>

      {/* ── HSL sliders ── */}
      <div>
        <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
          HSL Adjustment
          <HelpTooltip about="HSL Adjustment" text="Hue picks the color, saturation how strong it is, lightness how bright. ProffieOS stores red, green and blue; this is the easier way to choose." proffie="RotateColorsX<Int<hue>, Rgb<...>>" />
        </h3>
        <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
          {/* Hue */}
          <div className="flex items-center gap-2">
            <ScrubLabel
              htmlFor="hsl-hue"
              text="H"
              value={hsl.h}
              min={0}
              max={360}
              step={1}
              onScrub={(v) => handleHSLChange('h', Math.round(v))}
              className="text-ui-sm text-text-secondary w-6"
            />
            <input
              id="hsl-hue"
              type="range"
              min={0}
              max={360}
              value={Math.round(hsl.h)}
              onChange={(e) => handleHSLChange('h', Number(e.target.value))}
              className="flex-1"
              style={{
                background: 'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
              }}
            />
            <span className="text-ui-sm text-text-muted font-mono w-8 text-right">{Math.round(hsl.h)}</span>
          </div>

          {/* Saturation */}
          <div className="flex items-center gap-2">
            <ScrubLabel
              htmlFor="hsl-saturation"
              text="S"
              value={hsl.s}
              min={0}
              max={100}
              step={0.5}
              onScrub={(v) => handleHSLChange('s', Math.round(v))}
              className="text-ui-sm text-text-secondary w-6"
            />
            <input
              id="hsl-saturation"
              type="range"
              min={0}
              max={100}
              value={Math.round(hsl.s)}
              onChange={(e) => handleHSLChange('s', Number(e.target.value))}
              className="flex-1"
            />
            <span className="text-ui-sm text-text-muted font-mono w-8 text-right">{Math.round(hsl.s)}%</span>
          </div>

          {/* Lightness */}
          <div className="flex items-center gap-2">
            <ScrubLabel
              htmlFor="hsl-lightness"
              text="L"
              value={hsl.l}
              min={0}
              max={100}
              step={0.5}
              onScrub={(v) => handleHSLChange('l', Math.round(v))}
              className="text-ui-sm text-text-secondary w-6"
            />
            <input
              id="hsl-lightness"
              type="range"
              min={0}
              max={100}
              value={Math.round(hsl.l)}
              onChange={(e) => handleHSLChange('l', Number(e.target.value))}
              className="flex-1"
            />
            <span className="text-ui-sm text-text-muted font-mono w-8 text-right">{Math.round(hsl.l)}%</span>
          </div>
        </div>
      </div>

      {/* ── Gradient region (base channel only) ── */}
      <div
        data-testid="gradient-divider"
        className="pt-2 border-t border-border-subtle"
        aria-hidden={!showGradient}
      >
        <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
          ─── Gradient (base channel only) ───
        </h3>
      </div>
      {showGradient && <GradientEditor />}

      {/* ── RGB sliders ── */}
      <div>
        <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
          RGB Values
          <HelpTooltip about="RGB Values" text="Direct red/green/blue channel values (0-255). These map directly to ProffieOS Rgb<> template arguments. Tip: pure blue (0,0,255) draws less power than white (255,255,255)." proffie="Rgb<r,g,b>" />
        </h3>
        <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
          {(['r', 'g', 'b'] as const).map((ch) => (
            <div key={ch} className="flex items-center gap-2">
              <ScrubLabel
                htmlFor={`rgb-${ch}`}
                text={ch.toUpperCase()}
                value={activeColor[ch]}
                min={0}
                max={255}
                step={1}
                onScrub={(v) => handleRGBChange(ch, Math.round(v))}
                className="text-ui-sm text-text-secondary w-6"
              />
              <input
                id={`rgb-${ch}`}
                type="range"
                min={0}
                max={255}
                value={activeColor[ch]}
                onChange={(e) => handleRGBChange(ch, Number(e.target.value))}
                className="flex-1"
              />
              <span className="text-ui-sm text-text-muted font-mono w-8 text-right">{activeColor[ch]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Color Harmony ── */}
      <ColorHarmonySection
        activeColor={activeColor}
        activeChannel={effectiveChannel}
        setColor={setColor}
      />

      {/* ── Canon saber color presets ── */}
      <div>
        <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
          Canon Presets
          <HelpTooltip about="Canon Presets" text="Colors matched to the films and shows. Click one to use it for the color picked above." />
        </h3>
        <div className="flex gap-1.5 mb-2">
          {['all', 'jedi', 'sith', 'neutral'].map((cat) => (
            <button
              key={cat}
              onClick={() => setPresetFilter(cat)}
              className={`touch-target px-2 py-0.5 rounded text-ui-sm border transition-colors capitalize ${
                presetFilter === cat
                  ? 'border-accent bg-accent-dim text-accent'
                  : 'border-border-subtle text-text-muted hover:text-text-secondary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto">
          {filteredPresets.map((preset) => {
            const hex = toHex(preset.color);
            const isMatch =
              activeColor.r === preset.color.r &&
              activeColor.g === preset.color.g &&
              activeColor.b === preset.color.b;
            return (
              <button
                key={preset.id}
                onClick={() => handlePresetClick(preset)}
                className={`touch-target flex items-center gap-2 px-2 py-1.5 rounded text-left text-ui-sm border transition-colors ${
                  isMatch
                    ? 'border-accent bg-accent-dim text-accent'
                    : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/15 shrink-0"
                  style={{ backgroundColor: hex }}
                />
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Auto-suggest ── */}
      {effectiveChannel === 'baseColor' && (
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
          <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
            Auto-Suggest
            <HelpTooltip about="Auto-Suggest" text="Generates complementary clash and lockup colors based on your base color. Blue blades get warm orange clashes, green blades get white/yellow, etc." />
          </h3>
          <p className="text-ui-sm text-text-muted mb-2">
            Click to apply complementary colors for effects:
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                const clash = suggestClashColor(activeColor);
                setColor('clashColor', clash);
              }}
              className="touch-target flex items-center gap-1.5 px-2 py-1 rounded text-ui-sm border border-border-subtle bg-bg-deep text-text-secondary hover:border-accent transition-colors"
            >
              <span
                className="w-3 h-3 rounded-full border border-white/20"
                style={{ backgroundColor: toHex(suggestClashColor(activeColor)) }}
              />
              Clash
            </button>
            <button
              onClick={() => {
                const lockup = suggestLockupColor();
                setColor('lockupColor', lockup);
              }}
              className="touch-target flex items-center gap-1.5 px-2 py-1 rounded text-ui-sm border border-border-subtle bg-bg-deep text-text-secondary hover:border-accent transition-colors"
            >
              <span
                className="w-3 h-3 rounded-full border border-white/20"
                style={{ backgroundColor: toHex(suggestLockupColor()) }}
              />
              Lockup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Color Harmony Section ───

const HARMONY_TYPES: Array<{ id: HarmonyType; label: string; description: string }> = [
  { id: 'complementary', label: 'Comp', description: 'Opposite on the color wheel (high contrast)' },
  { id: 'analogous', label: 'Analog', description: 'Adjacent hues (harmonious, low contrast)' },
  { id: 'triadic', label: 'Triad', description: 'Three evenly spaced hues (vibrant, balanced)' },
  { id: 'split-complementary', label: 'Split', description: 'Two colors adjacent to the complement (balanced contrast)' },
  { id: 'tetradic', label: 'Tetra', description: 'Four evenly spaced hues (rich, complex)' },
];

const EFFECT_CHANNELS = ['clashColor', 'lockupColor', 'blastColor', 'dragColor', 'meltColor', 'lightningColor'] as const;

function ColorHarmonySection({
  activeColor,
  activeChannel,
  setColor,
}: {
  activeColor: { r: number; g: number; b: number };
  activeChannel: string;
  setColor: (channel: string, color: { r: number; g: number; b: number }) => void;
}) {
  const [harmonyType, setHarmonyType] = useState<HarmonyType>('complementary');
  const wheelRef = useRef<HTMLCanvasElement>(null);

  const harmonyColors = harmonyOf(activeColor, harmonyType);
  const activeHue = hueOf(activeColor);

  // Draw color wheel
  useEffect(() => {
    const canvas = wheelRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 4;

    ctx.clearRect(0, 0, size, size);

    // Draw hue ring
    for (let angle = 0; angle < 360; angle++) {
      const rad = (angle - 90) * (Math.PI / 180);
      ctx.beginPath();
      ctx.moveTo(center + (radius - 16) * Math.cos(rad), center + (radius - 16) * Math.sin(rad));
      ctx.lineTo(center + radius * Math.cos(rad), center + radius * Math.sin(rad));
      ctx.strokeStyle = `hsl(${angle}, 100%, 50%)`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw active color dot on wheel
    const activeRad = (activeHue - 90) * (Math.PI / 180);
    const dotR = radius - 8;
    ctx.beginPath();
    ctx.arc(center + dotR * Math.cos(activeRad), center + dotR * Math.sin(activeRad), 5, 0, Math.PI * 2);
    ctx.fillStyle = toHex(activeColor);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw harmony dots
    harmonyColors.forEach((hc) => {
      const hcRad = (hueOf(hc) - 90) * (Math.PI / 180);
      ctx.beginPath();
      ctx.arc(center + dotR * Math.cos(hcRad), center + dotR * Math.sin(hcRad), 4, 0, Math.PI * 2);
      ctx.fillStyle = toHex(hc);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Draw lines connecting active to harmony dots
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1;
    harmonyColors.forEach((hc) => {
      const hcRad = (hueOf(hc) - 90) * (Math.PI / 180);
      ctx.beginPath();
      ctx.moveTo(center + dotR * Math.cos(activeRad), center + dotR * Math.sin(activeRad));
      ctx.lineTo(center + dotR * Math.cos(hcRad), center + dotR * Math.sin(hcRad));
      ctx.stroke();
    });
  }, [activeColor, activeHue, harmonyColors]);

  const applyToEffects = useCallback(() => {
    // Distribute harmony colors across effect channels
    const channelsToFill = EFFECT_CHANNELS.slice(0, harmonyColors.length);
    channelsToFill.forEach((ch, i) => {
      setColor(ch, harmonyColors[i]);
    });
  }, [harmonyColors, setColor]);

  return (
    <div>
      <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
        Color Harmony
        <HelpTooltip about="Color Harmony" text="Generate complementary, analogous, or triadic colors from your active color. Apply them to effect channels for cohesive blade styling." />
      </h3>
      <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
        {/* Harmony type buttons */}
        <div className="flex flex-wrap gap-1">
          {HARMONY_TYPES.map((ht) => (
            <button
              key={ht.id}
              onClick={() => setHarmonyType(ht.id)}
              className={`touch-target px-2 py-1 rounded text-ui-sm font-medium transition-colors border ${
                harmonyType === ht.id
                  ? 'bg-accent-dim border-accent-border text-accent'
                  : 'bg-bg-primary border-border-subtle text-text-muted hover:text-text-secondary'
              }`}
              title={ht.description}
            >
              {ht.label}
            </button>
          ))}
        </div>

        {/* Wheel + swatches row */}
        <div className="flex items-start gap-3">
          <canvas
            ref={wheelRef}
            width={100}
            height={100}
            className="shrink-0 rounded"
          />
          <div className="flex-1 space-y-2">
            <div className="text-ui-xs text-text-muted">Generated colors:</div>
            <div className="flex flex-wrap gap-1.5">
              {harmonyColors.map((hc, i) => (
                <button
                  key={i}
                  onClick={() => setColor(activeChannel, hc)}
                  className="touch-target group relative"
                  aria-label={`Apply harmony color ${ledColorName(hc)} to ${activeChannel}`}
                  title={`${ledColorName(hc)}: Rgb<${hc.r},${hc.g},${hc.b}>`}
                >
                  <span
                    className="block w-7 h-7 rounded border border-white/15 group-hover:border-accent transition-colors"
                    style={{ backgroundColor: toHex(hc) }}
                  />
                </button>
              ))}
            </div>
            {activeChannel === 'baseColor' && harmonyColors.length > 0 && (
              <button
                onClick={applyToEffects}
                className="touch-target text-ui-xs px-2 py-1 rounded border border-border-subtle text-text-muted hover:text-accent hover:border-accent-border/40 transition-colors"
                title="Auto-assign harmony colors to clash, lockup, blast, etc."
              >
                Apply to effects
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
