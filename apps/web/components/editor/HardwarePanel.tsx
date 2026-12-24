'use client';

// ─── HardwarePanel — merged blade hardware + power draw ───
//
// v0.14.0 left-rail overhaul: BladeHardwarePanel and PowerDrawPanel are
// no longer separate cards. Power draw is a *consequence* of the
// hardware config (LEDs × brightness × style), not a parallel concern,
// so they live in one panel with cause flowing into effect.
//
// Layout, top to bottom:
//   1. CONFIGURATION header
//   2. Inputs:
//        – Board (inline picker)
//        – Topology (single / staff / crossguard / triple / inquisitor)
//        – Blade length (preset ladder; derives ledCount)
//        – Strip configuration (1..5 strip variants)
//        – LEDs (numeric override — bypass the blade-length preset)
//        – Brightness slider
//   3. Visual divider — "─── POWER DRAW (live) ───"
//   4. Power draw readout:
//        – Big "X.X A peak" / "X.X A battery limit" pair
//        – Headroom % indicator paired with StatusSignal glyph
//        – Per-LED breakdown (avg / peak mA + R/G/B channel bars)
//        – Battery preset selector + life estimate
//
// All math lives in `lib/powerDraw.ts` so it can be unit-tested
// without React or the UI store.

import { useMemo, type ReactNode } from 'react';
import { BLADE_DIAMETERS, DIFFUSION_TYPES, HILT_STYLES, SVG_HILT_STYLE_TO_ASSEMBLY } from '@/lib/blade/previewSaber';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { exportedBladeLeds, parseBladeLeds, usualBladeLeds } from '@/lib/bladeLeds';
import { BoardClashNote } from '@/components/shared/BoardClashNote';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { TOPOLOGY_PRESETS, type BladeConfig } from '@kyberstation/engine';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { RadialGauge } from '@/components/shared/RadialGauge';
import { StatusSignal } from '@/components/shared/StatusSignal';
import { BoardPicker } from '@/components/shared/BoardPicker';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import {
  computePowerDraw,
  classifyHeadroom,
  headroomLabel,
  BOARD_MAX_MA,
} from '@/lib/powerDraw';
import {
  BATTERIES,
  DEFAULT_CUSTOM_BATTERY,
  resolveBattery,
  exceedsBatteryMargin,
  type BatteryType,
} from '@/lib/batteryTypes';
import {
  BLADE_LENGTHS,
  bladeLedNote,
  inferBladeInches,
} from '@/lib/bladeLengths';

// ─── Local hardware-input constants ───
//
// BLADE_LENGTHS are derived from the engine's canonical BLADE_LENGTH_PRESETS
// via lib/bladeLengths.ts so the table only ever lives in one place — including
// the vendor-reality human captions (`Standard (36")`, `Combat (24")`, etc.).
// STRIP and TOPOLOGY tables stay local because they're UI-presentation enums
// with no engine-side counterpart.

const STRIP_TYPES = [
  { id: 'single', label: '1 strip', icon: '│', desc: 'The usual kind' },
  { id: 'dual-neo', label: '2 strips', icon: '║', desc: 'Brighter' },
  { id: 'tri-neo', label: '3 strips', icon: '┃┃┃', desc: 'Even light all round' },
  { id: 'quad-neo', label: '4 strips', icon: '╬', desc: 'Very even light' },
  { id: 'penta-neo', label: '5 strips', icon: '╬│', desc: 'The most light' },
];

// Topology BETA flag (2026-04-29): only single-blade is launch-shipped at
// full fidelity. Staff / Crossguard / Triple / Inquisitor (and Quad-Star
// / Split / Accent below in BladeCanvas's mirror list) are wired through
// the engine but render with WIP markers — flagged BETA in the UI so
// users know they're using a preview surface.
const TOPOLOGY_OPTIONS = [
  { id: 'single', label: 'Single Blade', icon: '╱', desc: 'Standard lightsaber', beta: false },
  { id: 'staff', label: 'Staff', icon: '╲╱', desc: 'A blade at each end', beta: true },
  { id: 'crossguard', label: 'Crossguard', icon: '┼', desc: 'Main blade and two short ones', beta: true },
  { id: 'triple', label: 'Triple', icon: '╲│╱', desc: 'Three blades', beta: true },
  { id: 'inquisitor', label: 'Inquisitor', icon: '◎', desc: 'Two blades on a spinning ring', beta: true },
];

// ─── Component ───────────────────────────────────────────────────────

/** How the saber itself is drawn. Only for looking at: nothing here is exported. */
function PreviewSaber() {
  const { hilt, tube, width, change } = usePreviewSaberStore();
  const pick = (label: string, help: string, value: string | number, onChange: (value: string) => void, options: ReactNode) => (
    <div>
      <div className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-1 flex items-center gap-1">
        {label}
        <HelpTooltip about={label} text={help} />
      </div>
      <select
        aria-label={`${label} in the preview`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="touch-target w-full bg-bg-deep border border-border-subtle rounded-interactive px-2 py-1.5 text-ui-sm text-text-primary focus:outline-none focus:border-accent-border"
      >
        {options}
      </select>
    </div>
  );
  const option = (o: { id: string; label: string }) => <option key={o.id} value={o.id}>{o.label}</option>;
  return (
    <div data-testid="preview-saber">
      <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-1">How it looks here</h4>
      <p className="text-ui-xs text-text-muted mb-2">Only for the preview in Advanced. Your saber gets none of it.</p>
      <div className="grid grid-cols-3 phone:grid-cols-1 gap-3">
        {pick('Hilt', 'The hilt drawn next to the blade.', hilt, (v) => change({ hilt: v }), (
          <>
            <optgroup label="Simple shapes">{HILT_STYLES.filter((h) => !(h.id in SVG_HILT_STYLE_TO_ASSEMBLY)).map(option)}</optgroup>
            <optgroup label="Drawn in detail">{HILT_STYLES.filter((h) => h.id in SVG_HILT_STYLE_TO_ASSEMBLY).map(option)}</optgroup>
          </>
        ))}
        {pick('Tube', 'How much the blade tube spreads the light. In a clear tube you see each LED.', tube, (v) => change({ tube: v }), DIFFUSION_TYPES.map(option))}
        {pick('Blade width', 'The outside width of the blade tube.', width, (v) => change({ width: Number(v) }), (
          BLADE_DIAMETERS.map((d) => <option key={d.inches} value={d.inches}>{d.label}</option>)
        ))}
      </div>
    </div>
  );
}

export function HardwarePanel(): JSX.Element {
  const config = useBladeStore((s) => s.config);
  const topology = useBladeStore((s) => s.topology);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const setTopology = useBladeStore((s) => s.setTopology);

  const brightness = useUIStore((s) => s.brightness);
  const setBrightness = useUIStore((s) => s.setBrightness);
  const batteryId = useUIStore((s) => s.batteryId);
  const setBatteryId = useUIStore((s) => s.setBatteryId);
  const customBattery = useUIStore((s) => s.customBattery);
  const setCustomBattery = useUIStore((s) => s.setCustomBattery);

  // Resolved battery — full spec used for the warning math + display.
  const battery: BatteryType = resolveBattery(batteryId, customBattery);

  const { boardId, setBoardId } = useBoardProfile();

  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const openChassisPicker = useChassisPickerStore((s) => s.open);
  const usualLeds = usualBladeLeds(saber);
  const exportedLeds = exportedBladeLeds(saber);

  // ─── Derived state ───
  const stripType = (config.stripType as string) ?? 'single';
  const ledCount = config.ledCount ?? 132;
  const baseColor = config.baseColor ?? { r: 0, g: 0, b: 255 };
  const currentLength = inferBladeInches(ledCount);

  // Makers put 128 to 144 LEDs in a 36" blade, so a number that isn't in our
  // table is normal. Only one that no single blade has is worth a remark.
  const ledCountIsUnusual = topology.presetId === 'single' && (ledCount < 40 || ledCount > 160);

  const stats = useMemo(
    () =>
      computePowerDraw({
        ledCount,
        stripType,
        baseColor,
        brightnessPct: brightness,
        batteryIdx: 0,
        capacityMah: battery.capacityMah,
      }),
    [ledCount, stripType, baseColor, brightness, battery.capacityMah],
  );

  const headroomVariant = classifyHeadroom(stats);
  const headroomText = headroomLabel(stats);

  // ─── Handlers ───
  /** The LEDs in the blade you own: for the preview, and for the saber's config.h. */
  const setLeds = (n: number) => {
    updateConfig({ ledCount: n });
    if (saber && usualLeds !== undefined) updateProfile(saber.id, { bladeLeds: parseBladeLeds(n) });
  };
  const handleLengthChange = (inches: number) => {
    const preset = BLADE_LENGTHS.find((b) => b.inches === inches);
    if (preset) setLeds(preset.ledCount);
  };

  const handleTopologyChange = (topoId: string) => {
    const topo = TOPOLOGY_PRESETS[topoId];
    if (topo) {
      setTopology(topo);
      updateConfig({ ledCount: topo.totalLEDs });
    }
  };

  const handleStripTypeChange = (sid: string) => {
    const isInHilt = sid.includes('cree');
    updateConfig({
      stripType: sid as BladeConfig['stripType'],
      bladeType: isInHilt ? 'in-hilt-led' : 'neopixel',
    });
  };

  const handleLedOverride = (raw: string) => {
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n > 0 && n <= 1024) {
      setLeds(n);
    }
  };

  // Convert mA → A for the radial gauge. Existing thresholds: 50% / 80%
  // of 5A = 2.5A warn / 4A critical.
  const drawAmps = stats.colorMA / 1000;
  const peakAmps = stats.peakMA / 1000;
  const budgetAmps = BOARD_MAX_MA / 1000;
  const warnAmps = budgetAmps * 0.50;
  const criticalAmps = budgetAmps * 0.80;

  // ── Battery margin check ──
  // The warning fires ONLY when peak draw exceeds 90% of the selected
  // battery's manufacturer-rated continuous discharge. No heuristics, no
  // guesses — just the math: peakDrawA > maxDischargeA × 0.9 → warn.
  const batteryWarning = exceedsBatteryMargin(peakAmps, battery.maxDischargeA);
  const batteryWarningPct = battery.maxDischargeA > 0
    ? Math.round((peakAmps / battery.maxDischargeA) * 100)
    : 0;

  return (
    <div className="space-y-4" data-testid="hardware-panel">
      {/* ─── CONFIGURATION header ─── */}
      <h3
        className="text-ui-sm text-accent uppercase tracking-widest font-semibold flex items-center gap-1 font-mono"
        data-testid="hw-section-config"
      >
        Configuration
        <HelpTooltip
          about="Configuration"
          text="What your saber is made of. The board and the number of LEDs reach your files. The shape, the strips, the brightness and the battery are for the preview and the power estimate."
        />
      </h3>

      {/* Board */}
      <div>
        <label className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-2 block">
          Board
        </label>
        <BoardPicker
          selectedBoardId={boardId}
          onSelect={(id) => setBoardId(id)}
          variant="inline"
        />
        <BoardClashNote className="mt-2" />
      </div>

      {/* Topology */}
      <div>
        <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
          Shape
          <HelpTooltip
            about="Shape"
            text="The shape of the saber in the preview. How many blades your saber really has, and how they are wired, comes from the saber you picked."
          />
        </h4>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Blade shape">
          {TOPOLOGY_OPTIONS.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={topology.presetId === t.id}
              onClick={() => handleTopologyChange(t.id)}
              className={`text-left px-3 py-2 rounded-interactive text-ui-xs transition-colors border ${
                topology.presetId === t.id
                  ? 'bg-accent-dim border-accent-border text-accent'
                  : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-ui-sm font-mono opacity-60" aria-hidden="true">
                  {t.icon}
                </span>
                <div>
                  <div className="font-medium flex items-center gap-1.5">
                    <span>{t.label}</span>
                    {t.beta && (
                      <span
                        className="text-ui-xs tracking-wider font-mono"
                        style={{ color: 'rgb(var(--status-magenta))' }}
                        aria-label="Beta feature"
                      >
                        BETA
                      </span>
                    )}
                  </div>
                  <div className="text-ui-xs text-text-muted mt-0.5">{t.desc}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Blade Length */}
      <div>
        <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
          Blade Length
          <HelpTooltip
            about="Blade Length"
            text="The length of the blade you own. It sets the number of LEDs, for the preview and for your saber's config.h."
            proffie="maxLedsPerStrip"
          />
        </h4>
        <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle">
          <div className="space-y-1.5 mb-3" role="radiogroup" aria-label="Blade length">
            {BLADE_LENGTHS.map((b) => (
              <button
                key={b.inches}
                role="radio"
                aria-checked={currentLength === b.inches}
                aria-label={`${b.label}, ${b.ledCount} LEDs`}
                onClick={() => handleLengthChange(b.inches)}
                className={`w-full flex items-center gap-2 px-2 py-1 rounded-interactive transition-colors ${
                  currentLength === b.inches
                    ? 'bg-accent-dim/40 text-accent'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span className="text-ui-sm w-28 text-left shrink-0">{b.label}</span>
                <div className="flex-1 h-2 bg-bg-deep rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      currentLength === b.inches ? 'bg-accent' : 'bg-text-muted/20'
                    }`}
                    style={{ width: `${(b.inches / 40) * 100}%` }}
                  />
                </div>
                <span className="text-ui-xs text-text-muted tabular-nums w-16 shrink-0 text-right">
                  {b.ledCount} LEDs
                </span>
              </button>
            ))}
          </div>
          <p className="text-ui-xs text-text-muted" data-testid="hw-led-note">{bladeLedNote(currentLength)}</p>
        </div>
      </div>

      {/* Strip Configuration */}
      <div>
        <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
          Strip Configuration
          <HelpTooltip
            about="Strip Configuration"
            text="How many LED strips sit side by side in the tube. This changes the glow in the preview and the power estimate. Your saber needs no setting for it: strips side by side all show the same."
          />
        </h4>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Strip configuration">
          {STRIP_TYPES.map((s) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={stripType === s.id}
              onClick={() => handleStripTypeChange(s.id)}
              className={`text-left px-3 py-2 rounded-interactive text-ui-xs transition-colors border ${
                stripType === s.id
                  ? 'bg-accent-dim border-accent-border text-accent'
                  : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-ui-sm font-mono opacity-60" aria-hidden="true">
                  {s.icon}
                </span>
                <div>
                  <div className="font-medium">{s.label}</div>
                  <div className="text-ui-xs text-text-muted mt-0.5">{s.desc}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <p className="text-ui-xs text-text-secondary" data-testid="hw-exported-leds">
        {exportedLeds !== undefined ? (
          <>
            config.h for {saber?.name}: <span className="font-mono">{exportedLeds}</span> LEDs.{' '}
            {saber?.bladeLeds !== undefined && saber.bladeLeds !== usualLeds ? (
              <button type="button" onClick={() => updateProfile(saber.id, { bladeLeds: undefined })} className="min-h-[24px] underline text-accent">
                Use the maker&rsquo;s {usualLeds}
              </button>
            ) : (
              'Pick a length or type a number to change it.'
            )}
            {ledCount !== exportedLeds && (
              <>
                {' '}This design is previewed with <span className="font-mono">{ledCount}</span>.{' '}
                <button type="button" onClick={() => updateConfig({ ledCount: exportedLeds })} className="min-h-[24px] underline text-accent">
                  Preview with {exportedLeds}
                </button>
              </>
            )}
          </>
        ) : saber?.hardwareProfileId ? (
          'Your pasted config.h sets the number of LEDs on the saber. Here it only changes the preview.'
        ) : (
          <>
            <button type="button" onClick={() => openChassisPicker()} className="min-h-[24px] underline text-accent">
              Pick your saber
            </button>{' '}
            to have the number of LEDs in its config.h.
          </>
        )}
      </p>

      {/* LED count override + brightness, side-by-side */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-1 flex items-center gap-1">
            <label htmlFor="hw-led-override">LEDs</label>
            <HelpTooltip about="LEDs" text="The exact number, if none of the lengths fits your blade." proffie="maxLedsPerStrip" />
          </div>
          <input
            id="hw-led-override"
            type="number"
            min={1}
            max={1024}
            value={ledCount}
            onChange={(e) => handleLedOverride(e.target.value)}
            aria-invalid={ledCountIsUnusual}
            aria-describedby={ledCountIsUnusual ? 'hw-led-override-warning' : undefined}
            className={`w-full bg-bg-deep border rounded-interactive px-2 py-1.5 text-ui-sm font-mono tabular-nums text-text-primary focus:outline-none ${
              ledCountIsUnusual
                ? 'border-[rgb(var(--badge-creative))] focus:border-[rgb(var(--badge-creative))]'
                : 'border-border-subtle focus:border-accent-border'
            }`}
            aria-label="LED count override"
            data-testid="hw-led-override"
          />
          {ledCountIsUnusual ? (
            <div
              id="hw-led-override-warning"
              role="status"
              aria-live="polite"
              data-testid="hw-led-override-warning"
              className="mt-1 text-ui-xs text-[rgb(var(--badge-creative))] leading-snug"
            >
              {ledCount < 40
                ? 'Very short for a blade: a 20" one has about 70 LEDs.'
                : 'More than one blade has: a 40" one has about 147 LEDs.'}
            </div>
          ) : null}
        </div>
        <div>
          <div className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-1 flex items-center gap-1">
            <label htmlFor="hw-brightness">Brightness</label>
            <HelpTooltip about="Brightness" text="Brightness of the preview, and part of the power estimate below. It is not exported: your saber runs at full brightness." />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="hw-brightness"
              type="range"
              min={0}
              max={100}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="flex-1 h-1 accent-accent"
              aria-label="Brightness percentage"
              data-testid="hw-brightness"
            />
            <span className="text-ui-xs font-mono tabular-nums text-text-secondary w-9 text-right">
              {brightness}%
            </span>
          </div>
        </div>
      </div>

      <PreviewSaber />

      {/* ─── Divider — POWER DRAW (live) ─── */}
      <div className="flex items-center gap-2 pt-2" aria-hidden="true">
        <span className="flex-1 h-px bg-border-subtle" />
        <span className="text-ui-xs text-text-muted font-mono uppercase tracking-widest">
          Power Draw (live)
        </span>
        <span className="flex-1 h-px bg-border-subtle" />
      </div>

      {/* ─── Big readout — peak A / battery limit + headroom signal ─── */}
      <div
        className="bg-bg-surface rounded-panel p-3 border border-border-subtle flex items-center gap-4"
        data-testid="hw-power-readout"
      >
        <RadialGauge
          value={drawAmps}
          max={budgetAmps}
          unit="A"
          label="THIS COLOR"
          tiers={{ warn: warnAmps, critical: criticalAmps }}
          glyphPairing
          size={120}
          pulseOnThresholdCrossing
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold font-mono tabular-nums text-text-primary" data-testid="hw-peak-amps">
              {peakAmps.toFixed(1)} A
            </span>
            <span className="text-ui-xs text-text-muted">with every LED white</span>
          </div>
          <div className="text-ui-xs text-text-muted">
            <span className="tabular-nums">{budgetAmps.toFixed(1)} A</span> is what we count with for the board
          </div>
          <div data-testid="hw-headroom-signal">
            <StatusSignal variant={headroomVariant} size="sm" label={headroomText}>
              {headroomText}
            </StatusSignal>
          </div>
        </div>
      </div>

      {/* Per-LED breakdown — avg / peak / total LEDs / runtime */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
          <div className="text-ui-xs text-text-muted">With every LED white</div>
          <div className="text-ui-sm font-mono tabular-nums text-text-secondary">
            {stats.peakMA.toLocaleString()} mA
          </div>
        </div>
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
          <div className="text-ui-xs text-text-muted">This color, on average</div>
          <div className="text-ui-sm font-mono tabular-nums text-text-secondary">
            {stats.avgMA.toLocaleString()} mA
          </div>
        </div>
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
          <div className="text-ui-xs text-text-muted">LEDs in all</div>
          <div className="text-ui-sm font-mono tabular-nums text-text-secondary">
            {stats.totalLEDs}
          </div>
        </div>
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle">
          <div className="text-ui-xs text-text-muted">Running time, about</div>
          <div className="text-ui-sm font-mono tabular-nums text-text-secondary" data-testid="hw-runtime">
            {stats.runtimeMinutes >= 60
              ? `${Math.floor(stats.runtimeMinutes / 60)}h ${stats.runtimeMinutes % 60}m`
              : `${stats.runtimeMinutes}m`}
          </div>
        </div>
      </div>

      {/* Per-channel R/G/B breakdown — channel hex stays literal R/G/B identity */}
      <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle space-y-1.5">
        <div className="text-ui-xs text-text-muted mb-1">Red, green and blue</div>
        {[
          { label: 'R', value: stats.rMA, color: '#ef4444' },
          { label: 'G', value: stats.gMA, color: '#22c55e' },
          { label: 'B', value: stats.bMA, color: '#3b82f6' },
        ].map((ch) => {
          const denom = stats.colorMA - 50; // BOARD_IDLE_MA inlined to avoid extra import
          const chPercent = denom > 0 ? (ch.value / denom) * 100 : 0;
          return (
            <div key={ch.label} className="flex items-center gap-2">
              <span className="text-ui-xs font-mono w-4" style={{ color: ch.color }}>
                {ch.label}
              </span>
              <div className="flex-1 h-2 bg-bg-deep rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, chPercent)}%`,
                    opacity: 0.7,
                    background: ch.color,
                  }}
                />
              </div>
              <span className="text-ui-xs font-mono text-text-muted w-14 text-right tabular-nums">
                {ch.value} mA
              </span>
            </div>
          );
        })}
      </div>

      {/* ─── Battery (selector + spec readout + safety check) ─── */}
      <div data-testid="hw-battery-section">
        <div className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
          <label htmlFor="hw-battery-id">Battery</label>
          <HelpTooltip
            about="Battery"
            text="What powers your saber. Used for the running time and the warning below; nothing about it is exported. The warning comes when the blade could ask for more than 90% of what the battery can give without a break."
          />
        </div>
        <select
          id="hw-battery-id"
          value={batteryId}
          onChange={(e) => setBatteryId(e.target.value)}
          aria-label="Battery type"
          aria-describedby="hw-battery-spec"
          className="w-full bg-bg-deep border border-border-subtle rounded-interactive px-2 py-1.5 text-ui-sm text-text-primary mb-2"
          data-testid="hw-battery-select"
        >
          {BATTERIES.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
          <option value="custom">Another battery (type its numbers)</option>
        </select>

        {/* Custom battery editor — only shown for the 'custom' selection. */}
        {batteryId === 'custom' && (
          <div
            className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2 mb-2"
            data-testid="hw-battery-custom-editor"
          >
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="hw-battery-custom-mah"
                  className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-1 block"
                >
                  mAh
                </label>
                <input
                  id="hw-battery-custom-mah"
                  type="number"
                  min={100}
                  max={20000}
                  value={(customBattery ?? DEFAULT_CUSTOM_BATTERY).capacityMah}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isFinite(n) || n <= 0) return;
                    setCustomBattery({
                      ...(customBattery ?? DEFAULT_CUSTOM_BATTERY),
                      capacityMah: n,
                    });
                  }}
                  className="w-full bg-bg-deep border border-border-subtle rounded-interactive px-2 py-1 text-ui-sm font-mono tabular-nums text-text-primary"
                  data-testid="hw-battery-custom-mah"
                />
              </div>
              <div>
                <label
                  htmlFor="hw-battery-custom-amax"
                  className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-1 block"
                >
                  Max A
                </label>
                <input
                  id="hw-battery-custom-amax"
                  type="number"
                  min={1}
                  max={100}
                  step={0.5}
                  value={(customBattery ?? DEFAULT_CUSTOM_BATTERY).maxDischargeA}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value);
                    if (!Number.isFinite(n) || n <= 0) return;
                    setCustomBattery({
                      ...(customBattery ?? DEFAULT_CUSTOM_BATTERY),
                      maxDischargeA: n,
                    });
                  }}
                  className="w-full bg-bg-deep border border-border-subtle rounded-interactive px-2 py-1 text-ui-sm font-mono tabular-nums text-text-primary"
                  data-testid="hw-battery-custom-amax"
                />
              </div>
              <div>
                <label
                  htmlFor="hw-battery-custom-volt"
                  className="text-ui-xs text-text-muted uppercase tracking-wider font-mono mb-1 block"
                >
                  Volts
                </label>
                <input
                  id="hw-battery-custom-volt"
                  type="number"
                  min={2.5}
                  max={4.5}
                  step={0.1}
                  value={(customBattery ?? DEFAULT_CUSTOM_BATTERY).voltageNominal}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value);
                    if (!Number.isFinite(n) || n <= 0) return;
                    setCustomBattery({
                      ...(customBattery ?? DEFAULT_CUSTOM_BATTERY),
                      voltageNominal: n,
                    });
                  }}
                  className="w-full bg-bg-deep border border-border-subtle rounded-interactive px-2 py-1 text-ui-sm font-mono tabular-nums text-text-primary"
                  data-testid="hw-battery-custom-volt"
                />
              </div>
            </div>
            <div className="text-ui-xs text-text-muted leading-snug">
              The numbers are in the maker&apos;s data sheet. Max A is what it can give without a break; the
              warning below goes by it.
            </div>
          </div>
        )}

        {/* Spec readout — shows the resolved battery's specs for transparency. */}
        <div
          id="hw-battery-spec"
          className="bg-bg-surface rounded-panel p-2 border border-border-subtle text-ui-xs text-text-muted grid grid-cols-3 gap-2"
          data-testid="hw-battery-spec"
        >
          <div>
            <div className="text-text-muted uppercase tracking-wider font-mono mb-0.5">
              Capacity
            </div>
            <div className="text-text-secondary font-mono tabular-nums">
              {battery.capacityMah.toLocaleString()} mAh
            </div>
          </div>
          <div>
            <div className="text-text-muted uppercase tracking-wider font-mono mb-0.5">
              Max A
            </div>
            <div className="text-text-secondary font-mono tabular-nums">
              {battery.maxDischargeA} A
            </div>
          </div>
          <div>
            <div className="text-text-muted uppercase tracking-wider font-mono mb-0.5">
              Voltage
            </div>
            <div className="text-text-secondary font-mono tabular-nums">
              {battery.voltageNominal.toFixed(1)} V
            </div>
          </div>
        </div>
        {battery.notes && (
          <div className="text-ui-xs text-text-muted mt-1 leading-snug">
            {battery.notes}
          </div>
        )}

        {/* Battery margin warning — fires only when math justifies it. */}
        {batteryWarning && (
          <div
            className="text-ui-xs p-2 mt-2 rounded-interactive border flex items-start gap-2"
            style={{
              background: 'rgb(var(--status-error) / 0.1)',
              borderColor: 'rgb(var(--status-error) / 0.3)',
              color: 'rgb(var(--status-error))',
            }}
            data-testid="hw-battery-warning"
            role="alert"
          >
            <span aria-hidden="true">⚠</span>
            <span>
              At its brightest the blade asks for{' '}
              <span className="font-mono tabular-nums">
                {peakAmps.toFixed(1)} A
              </span>
              . The {battery.label.split(' (')[0]} is made for up to{' '}
              <span className="font-mono tabular-nums">
                {battery.maxDischargeA} A
              </span>
              , so that is {batteryWarningPct}% of it. Use a battery that can give more, or lower the
              brightness.
            </span>
          </div>
        )}
      </div>

      {/* Warnings */}
      {stats.overLimit && (
        <div
          className="text-ui-xs p-2 rounded-interactive border flex items-start gap-2"
          style={{
            background: 'rgb(var(--status-error) / 0.1)',
            borderColor: 'rgb(var(--status-error) / 0.3)',
            color: 'rgb(var(--status-error))',
          }}
          data-testid="hw-overlimit-warning"
        >
          <span aria-hidden="true">✕</span>
          <span>
            All LEDs in full white would take {(stats.peakMA / 1000).toFixed(1)} A, more than the 5 A
              we warn at. Lower the brightness, or keep long full-white flashes out of the design.
          </span>
        </div>
      )}
      {stats.runtimeMinutes < 30 && !stats.overLimit && (
        <div
          className="text-ui-xs p-2 rounded-interactive border flex items-start gap-2"
          style={{
            background: 'rgb(var(--status-warn) / 0.1)',
            borderColor: 'rgb(var(--status-warn) / 0.3)',
            color: 'rgb(var(--status-warn))',
          }}
        >
          <span aria-hidden="true">⚠</span>
          <span>
            This battery lasts less than about 30 minutes. A bigger one or less brightness helps.
          </span>
        </div>
      )}
    </div>
  );
}
