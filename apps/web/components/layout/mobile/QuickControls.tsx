'use client';

// ─── QuickControls — Phase 4.3 (2026-04-30) ─────────────────────────────────
//
// 2-col grid of MiniSlider knobs sitting above the main content on the
// editing tabs (Color / Style / Motion / FX). Per "Claude Design Mobile
// handoff/HANDOFF.md" §"Quick controls" + the v1-synthesis bodies, the
// slider set differs per section:
//
//   COLOR  → Hue / Sat / Bright / Shimmer / two of the style's own
//   STYLE  → Tempo / Depth / Wave / Emitter / Shimmer / Hue Shft
//   MOTION → Swing / Stab / Twist / Angle / Auto Sw / Auto Du
//
// The last two sliders are the first two settings of the blade style
// (STYLE_PARAMS). A style without settings leaves them out.

import { STYLE_PARAMS } from '@/components/editor/blade-style/styleCatalog';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { rgbToHsl, hslToRgb } from '@/lib/colorHsl';
import { MiniSlider } from '@/components/layout/mobile/MiniSlider';
import { useParameterSheetStore } from '@/stores/parameterSheetStore';

/** Color-tab QuickControls — wired against bladeStore + uiStore.
 *  Long-press → parameterSheetStore opens the deep-edit sheet for
 *  the matching parameter. The sheet itself is mounted by
 *  ParameterSheetHost at the MobileShell level. */
export function ColorQuickControls() {
  const baseColor = useBladeStore((s) => s.config.baseColor);
  const shimmer = useBladeStore((s) => s.config.shimmer ?? 0);
  const config = useBladeStore((s) => s.config);
  const styleParams = (STYLE_PARAMS[config.style] ?? []).slice(0, 2);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const brightness = useUIStore((s) => s.brightness);
  const setBrightness = useUIStore((s) => s.setBrightness);
  const openSheet = useParameterSheetStore((s) => s.open);

  const hsl = rgbToHsl(baseColor.r, baseColor.g, baseColor.b);

  function setHue(h: number) {
    const next = hslToRgb(h, hsl.s, hsl.l);
    updateConfig({ baseColor: next });
  }
  function setSat(s: number) {
    const next = hslToRgb(hsl.h, s, hsl.l);
    updateConfig({ baseColor: next });
  }
  function setShimmer(v: number) {
    updateConfig({ shimmer: v });
  }

  // ── Sheet open handlers ─────────────────────────────────────────
  // Each handler builds a fresh spec on the fly so `read` / `write`
  // close over the latest hsl baseline. The store doesn't memoize the
  // spec — it just hands it to the host at render time. Reset value
  // for each is the canonical default (Obi-Wan Blue HSL components +
  // 100% brightness + 10% shimmer).
  function openHueSheet() {
    openSheet({
      id: 'hue',
      title: 'Edit Hue',
      unit: '°',
      min: 0,
      max: 359,
      step: 1,
      color: 'accent',
      defaultValue: 207,
      formatDisplay: (v) => Math.round(v).toString(),
      read: () => {
        const c = useBladeStore.getState().config.baseColor;
        return rgbToHsl(c.r, c.g, c.b).h;
      },
      write: (h) => {
        const c = useBladeStore.getState().config.baseColor;
        const cur = rgbToHsl(c.r, c.g, c.b);
        useBladeStore.getState().updateConfig({
          baseColor: hslToRgb(h, cur.s, cur.l),
        });
      },
    });
  }
  function openSatSheet() {
    openSheet({
      id: 'sat',
      title: 'Edit Saturation',
      unit: '%',
      min: 0,
      max: 100,
      step: 1,
      color: 'accent',
      defaultValue: 100,
      formatDisplay: (v) => Math.round(v).toString(),
      read: () => {
        const c = useBladeStore.getState().config.baseColor;
        return rgbToHsl(c.r, c.g, c.b).s;
      },
      write: (sat) => {
        const c = useBladeStore.getState().config.baseColor;
        const cur = rgbToHsl(c.r, c.g, c.b);
        useBladeStore.getState().updateConfig({
          baseColor: hslToRgb(cur.h, sat, cur.l),
        });
      },
    });
  }
  function openBrightSheet() {
    openSheet({
      id: 'bright',
      title: 'Edit Brightness',
      unit: '%',
      min: 0,
      max: 100,
      step: 1,
      color: 'warm',
      defaultValue: 100,
      formatDisplay: (v) => Math.round(v).toString(),
      read: () => useUIStore.getState().brightness,
      write: (v) => useUIStore.getState().setBrightness(v),
    });
  }
  function openShimmerSheet() {
    openSheet({
      id: 'shimmer',
      title: 'Edit Shimmer',
      unit: '%',
      min: 0,
      max: 1,
      step: 0.01,
      color: 'info',
      defaultValue: 0.1,
      formatDisplay: (v) => Math.round(v * 100).toString(),
      read: () => useBladeStore.getState().config.shimmer ?? 0,
      write: (v) => useBladeStore.getState().updateConfig({ shimmer: v }),
    });
  }

  return (
    <div
      className="quick-controls grid gap-2 p-3 bg-bg-primary border-b border-border-subtle"
      style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
      role="group"
      aria-label="Quick controls"
      data-quick-controls="color"
    >
      <MiniSlider
        label="Hue"
        displayValue={Math.round(hsl.h).toString()}
        unit="°"
        value={hsl.h}
        min={0}
        max={359}
        step={1}
        color="accent"
        onChange={setHue}
        onLongPress={openHueSheet}
      />
      <MiniSlider
        label="Sat"
        displayValue={Math.round(hsl.s).toString()}
        unit="%"
        value={hsl.s}
        min={0}
        max={100}
        step={1}
        color="accent"
        onChange={setSat}
        onLongPress={openSatSheet}
      />
      <MiniSlider
        label="Bright"
        displayValue={brightness.toString()}
        unit="%"
        value={brightness}
        min={0}
        max={100}
        step={1}
        color="warm"
        onChange={setBrightness}
        onLongPress={openBrightSheet}
      />
      <MiniSlider
        label="Shimmer"
        displayValue={Math.round(shimmer * 100).toString()}
        unit="%"
        value={shimmer}
        min={0}
        max={1}
        step={0.01}
        color="info"
        onChange={setShimmer}
        onLongPress={openShimmerSheet}
      />
      {styleParams.map((param) => {
        const value = (config[param.key] as number | undefined) ?? param.defaultValue;
        return (
          <MiniSlider
            key={param.key}
            label={param.label}
            displayValue={String(Math.round(value * 100) / 100)}
            value={value}
            min={param.min}
            max={param.max}
            step={param.step}
            color="info"
            onChange={(v) => updateConfig({ [param.key]: v })}
          />
        );
      })}
    </div>
  );
}
