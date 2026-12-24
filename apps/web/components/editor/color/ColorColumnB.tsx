'use client';

// ─── ColorColumnB — Sidebar A/B v2 Phase 3 ────────────────────────────
//
// Deep editor for whichever channel is active in Column A. Renders, in
// top-to-bottom order:
//
//   1. Header — channel name (BASE / CLASH / LOCKUP / BLAST) + current hex.
//   2. Color preview swatch (as the blade shows it),
//      hex input, and RGB/HSL readouts.
//   3. HSL sliders (H · S · L).
//   4. RGB sliders (R · G · B).
//   5. Color Harmony section (wheel + complementary/analogous/triadic
//      generated colors, with "Apply to effects" on Base channel).
//   6. Auto-Suggest clash / lockup buttons (Base channel only).
//   7. GradientEditorPanel — only on Base channel (shared `lib/gradient`).
//
// Mirrors the inline picker + harmony + gradient blocks from legacy
// `ColorPanel.tsx`. The 24-canon-preset list moved to Column A; the
// channel selector moved to Column A's sticky-top tabs. Everything
// else in this column is the same as the legacy panel (same store
// wiring, same math, same components).
//
// Per `docs/SIDEBAR_AB_LAYOUT_v2_DESIGN.md` §4.2:
//   - HSL/RGB/hex picker
//   - Harmony picker (`getHarmonyColors`)
//   - Auto-suggest clash button
//   - GradientEditorPanel mount — only on Base channel

import {
  useState,
  useCallback,
  useRef,
  useEffect,
} from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { Button } from '../composition/parts';
import type { HarmonyType } from '@kyberstation/engine';
import { ledColorName } from '@/lib/saberColorNames';
import { useDragToScrub } from '@/hooks/useDragToScrub';
import { GradientEditorPanel } from '@/lib/gradient';
import { fromHex, toHex } from '@/lib/ledColor';
import { colorChannels } from './colorCatalog';
import { harmonyOf, hueOf, suggestClashColor, suggestLockupColor, useLedHsl } from '@/lib/ledHsl';

// ─── Drag-to-scrub label (mirrored from ColorPanel) ───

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
      {...pointerHandlers}
      className={`cursor-ew-resize select-none touch-none ${className}`}
      style={{ touchAction: 'none' }}
    >
      {text}
    </label>
  );
}

// ─── Harmony types (mirrors ColorPanel) ───

const HARMONY_TYPES: Array<{ id: HarmonyType; label: string; description: string }> = [
  { id: 'complementary',       label: 'Opposite', description: 'The color across the wheel. The strongest contrast.' },
  { id: 'analogous',           label: 'Neighbors', description: 'The colors right next to it. Calm, little contrast.' },
  { id: 'triadic',             label: 'Three', description: 'Three colors spread evenly around the wheel.' },
  { id: 'split-complementary', label: 'Split', description: 'The two colors beside the opposite one. A softer contrast.' },
  { id: 'tetradic',            label: 'Four', description: 'Four colors spread evenly around the wheel.' },
];

const EFFECT_CHANNELS = [
  'clashColor',
  'lockupColor',
  'blastColor',
  'dragColor',
  'meltColor',
  'lightningColor',
] as const;

// ─── Component ───

export function ColorColumnB(): JSX.Element {
  const config = useBladeStore((s) => s.config);
  const setColor = useBladeStore((s) => s.setColor);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const activeChannel = useUIStore((s) => s.activeColorChannel);

  const [hexInput, setHexInput] = useState('');
  const [hexFocused, setHexFocused] = useState(false);
  const [harmonyType, setHarmonyType] = useState<HarmonyType>('complementary');
  const wheelRef = useRef<HTMLCanvasElement>(null);

  // Coerce non-canonical channels (legacy `dragColor` etc.) → baseColor.
  const channels = colorChannels(config);
  const { key: effectiveChannel, label: channelLabel, description: channelDescription, color: activeColor } =
    channels.find((c) => c.key === activeChannel) ?? channels[0]!;
  const [hsl, handleHSLChange] = useLedHsl(activeColor, useCallback((c) => setColor(effectiveChannel, c), [effectiveChannel, setColor]));
  const currentHex = toHex(activeColor).toUpperCase();

  // Sync hex input on external changes (slider, preset, etc.).
  useEffect(() => {
    if (!hexFocused) {
      setHexInput(currentHex);
    }
  }, [currentHex, hexFocused]);

  const handleHexSubmit = useCallback(
    (value: string) => {
      const cleaned = value.trim().replace(/^#?/, '#');
      if (/^#[a-fA-F0-9]{6}$/.test(cleaned)) {
        const rgb = fromHex(cleaned);
        setColor(effectiveChannel, rgb);
      }
    },
    [effectiveChannel, setColor],
  );

  const handleRGBChange = useCallback(
    (field: 'r' | 'g' | 'b', value: number) => {
      const newColor = { ...activeColor, [field]: value };
      setColor(effectiveChannel, newColor);
    },
    [activeColor, effectiveChannel, setColor],
  );

  // Color harmony — derive once per render.
  const harmonyColors = harmonyOf(activeColor, harmonyType);
  const activeHue = hueOf(activeColor);

  // Draw the harmony color wheel.
  useEffect(() => {
    const canvas = wheelRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 4;

    ctx.clearRect(0, 0, size, size);

    // Hue ring
    for (let angle = 0; angle < 360; angle++) {
      const rad = (angle - 90) * (Math.PI / 180);
      ctx.beginPath();
      ctx.moveTo(
        center + (radius - 16) * Math.cos(rad),
        center + (radius - 16) * Math.sin(rad),
      );
      ctx.lineTo(center + radius * Math.cos(rad), center + radius * Math.sin(rad));
      ctx.strokeStyle = `hsl(${angle}, 100%, 50%)`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Active color dot
    const activeRad = (activeHue - 90) * (Math.PI / 180);
    const dotR = radius - 8;
    ctx.beginPath();
    ctx.arc(center + dotR * Math.cos(activeRad), center + dotR * Math.sin(activeRad), 5, 0, Math.PI * 2);
    ctx.fillStyle = toHex(activeColor);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Harmony dots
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

    // Connecting lines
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

  const applyHarmonyToEffects = useCallback(() => {
    const channelsToFill = EFFECT_CHANNELS.slice(0, harmonyColors.length);
    channelsToFill.forEach((ch, i) => {
      setColor(ch, harmonyColors[i]);
    });
  }, [harmonyColors, setColor]);

  const isBaseChannel = effectiveChannel === 'baseColor';

  return (
    <div className="flex flex-col h-full" data-testid="color-column-b">
      {/* Sticky header — channel name + current hex. */}
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-baseline gap-3">
          <h3 className="text-ui-sm text-text-primary">
            {channelLabel}
          </h3>
          <span className="text-ui-xs text-text-muted font-mono">{currentHex}</span>
          <span className="text-ui-xs text-text-muted">{channelDescription}</span>
        </div>
      </header>

      {/* Scrolling body. */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {/* Color preview + hex input */}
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
                aria-label={`Color picker: ${channelLabel}`}
                data-help="color-picker"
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
                aria-label={`Color code: ${channelLabel}`}
                title="The color as a web code, like #FF0000. Paste one here."
                className="w-20 min-h-6 px-1.5 py-0.5 rounded text-ui-xs font-mono bg-bg-deep border border-border-subtle text-text-secondary focus:border-accent focus:text-accent focus:outline-none transition-colors"
              />
            </div>
            <div className="text-ui-sm text-accent italic leading-tight">
              {ledColorName(activeColor)}
            </div>
            <div className="text-ui-sm text-text-muted" title="LEDs give half the light for half the number, screens do not. So the saber needs other numbers than the web code for the same color.">
              On the saber: <span className="font-mono">Rgb&lt;{activeColor.r},{activeColor.g},{activeColor.b}&gt;</span>
            </div>
          </div>
        </div>

        {/* HSL sliders */}
        <div>
          <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
            Hue, saturation, lightness
            <HelpTooltip
              about="Hue, saturation, lightness"
              text="Hue picks the color, saturation how strong it is, lightness how bright. Usually easier than mixing red, green and blue. On a blade, strong colors look best: a pale one soon looks white."
              proffie="RotateColorsX<Int<hue>, Rgb<...>>"
            />
          </h3>
          <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
            {/* Hue */}
            <div className="flex items-center gap-2">
              <ScrubLabel
                htmlFor="cb-hsl-hue"
                text="Hue"
                value={hsl.h}
                min={0}
                max={360}
                step={1}
                onScrub={(v) => handleHSLChange('h', Math.round(v))}
                className="text-ui-sm text-text-secondary w-20"
              />
              <input
                id="cb-hsl-hue"
                type="range"
                min={0}
                max={360}
                value={Math.round(hsl.h)}
                onChange={(e) => handleHSLChange('h', Number(e.target.value))}
                className="flex-1"
                style={{
                  background:
                    'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                }}
              />
              <span className="text-ui-sm text-text-muted font-mono w-8 text-right">
                {Math.round(hsl.h)}
              </span>
            </div>
            {/* Saturation */}
            <div className="flex items-center gap-2">
              <ScrubLabel
                htmlFor="cb-hsl-saturation"
                text="Saturation"
                value={hsl.s}
                min={0}
                max={100}
                step={0.5}
                onScrub={(v) => handleHSLChange('s', Math.round(v))}
                className="text-ui-sm text-text-secondary w-20"
              />
              <input
                id="cb-hsl-saturation"
                type="range"
                min={0}
                max={100}
                value={Math.round(hsl.s)}
                onChange={(e) => handleHSLChange('s', Number(e.target.value))}
                className="flex-1"
              />
              <span className="text-ui-sm text-text-muted font-mono w-8 text-right">
                {Math.round(hsl.s)}%
              </span>
            </div>
            {/* Lightness */}
            <div className="flex items-center gap-2">
              <ScrubLabel
                htmlFor="cb-hsl-lightness"
                text="Lightness"
                value={hsl.l}
                min={0}
                max={100}
                step={0.5}
                onScrub={(v) => handleHSLChange('l', Math.round(v))}
                className="text-ui-sm text-text-secondary w-20"
              />
              <input
                id="cb-hsl-lightness"
                type="range"
                min={0}
                max={100}
                value={Math.round(hsl.l)}
                onChange={(e) => handleHSLChange('l', Number(e.target.value))}
                className="flex-1"
              />
              <span className="text-ui-sm text-text-muted font-mono w-8 text-right">
                {Math.round(hsl.l)}%
              </span>
            </div>
          </div>
        </div>

        {/* RGB sliders */}
        <div>
          <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
            Red, green, blue
            <HelpTooltip
              about="Red, green, blue"
              text="How bright each of the three small lights in every LED is, from 0 to 255. This is what goes into your saber. White uses all three, so it draws the most power."
              proffie="Rgb<r,g,b>"
            />
          </h3>
          <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
            {(['r', 'g', 'b'] as const).map((ch) => (
              <div key={ch} className="flex items-center gap-2">
                <ScrubLabel
                  htmlFor={`cb-rgb-${ch}`}
                  text={{ r: 'Red', g: 'Green', b: 'Blue' }[ch]}
                  value={activeColor[ch]}
                  min={0}
                  max={255}
                  step={1}
                  onScrub={(v) => handleRGBChange(ch, Math.round(v))}
                  className="text-ui-sm text-text-secondary w-20"
                />
                <input
                  id={`cb-rgb-${ch}`}
                  type="range"
                  min={0}
                  max={255}
                  value={activeColor[ch]}
                  onChange={(e) => handleRGBChange(ch, Number(e.target.value))}
                  className="flex-1"
                />
                <span className="text-ui-sm text-text-muted font-mono w-8 text-right">
                  {activeColor[ch]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Color Harmony */}
        <div>
          <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
            Color Harmony
            <HelpTooltip about="Color Harmony" text="Colors that go well with the one you are editing, picked by their place on the color wheel. Click one to use it, or give them to clash, lockup and blast all at once." />
          </h3>
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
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
            <div className="flex items-start gap-3">
              <canvas ref={wheelRef} width={100} height={100} className="shrink-0 rounded" />
              <div className="flex-1 space-y-2">
                <div className="text-ui-xs text-text-muted">Click one to use it:</div>
                <div className="flex flex-wrap gap-1.5">
                  {harmonyColors.map((hc, i) => (
                    <button
                      key={i}
                      onClick={() => setColor(effectiveChannel, hc)}
                      className="touch-target group relative"
                      data-help="color-match"
                      aria-label={`Use ${ledColorName(hc)} for ${channelLabel}`}
                      title={ledColorName(hc)}
                    >
                      <span
                        className="block w-7 h-7 rounded border border-white/15 group-hover:border-accent transition-colors"
                        style={{ backgroundColor: toHex(hc) }}
                      />
                    </button>
                  ))}
                </div>
                {isBaseChannel && harmonyColors.length > 0 && (
                  <button
                    onClick={applyHarmonyToEffects}
                    className="touch-target text-ui-xs px-2 py-1 rounded border border-border-subtle text-text-muted hover:text-accent hover:border-accent-border/40 transition-colors"
                    title="Gives these colors to clash, lockup, blast and so on, in this order. Undo brings yours back."
                  >
                    Use for the effects
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Auto-Suggest — Base channel only. */}
        {isBaseChannel && (
          <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
            <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
              Colors that stand out
              <HelpTooltip about="Colors that stand out" text="A flash in nearly the same color as the blade is hard to see. These two are picked to show up against yours." />
            </h3>
            <div className="flex gap-2" data-help="color-stand-out">
              <button
                onClick={() => {
                  const clash = suggestClashColor(activeColor);
                  setColor('clashColor', clash);
                }}
                className="touch-target flex items-center gap-1.5 px-2 py-1 rounded text-ui-sm border border-border-subtle bg-bg-deep text-text-secondary hover:border-accent transition-colors"
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/20"
                  style={{
                    backgroundColor: toHex(suggestClashColor(activeColor)),
                  }}
                />
                Use for clashes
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
                  style={{
                    backgroundColor: toHex(suggestLockupColor()),
                  }}
                />
                Use for lockups
              </button>
            </div>
          </div>
        )}

        {/* Gradient editor — Base channel only. `<GradientEditorPanel>`
            wraps the shared editor body in a CollapsibleSection. State lives
            in `config.gradientStops` + `config.gradientInterpolation` via
            `bladeStore`, so consumers just mount the panel. */}
        {isBaseChannel && (
          <div>
            <h3 className="text-ui-sm text-accent font-semibold mb-1.5 flex items-center gap-1">
              Gradient
              <HelpTooltip about="Gradient" text="Several colors along the blade, from hilt to tip. Click the bar to add one, drag to move it, and press Delete to take it out. Only the style Gradient shows them." />
            </h3>
            {config.style === 'gradient' ? (
              <GradientEditorPanel persistKey="ColorColumnB.gradient" />
            ) : (
              <div data-help="use-gradient" className="flex flex-wrap items-center gap-2 text-ui-sm text-text-secondary">
                <span>Your blade style shows one color. The style Gradient fades between several.</span>
                <Button onClick={() => updateConfig({ style: 'gradient' })}>Use Gradient</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
