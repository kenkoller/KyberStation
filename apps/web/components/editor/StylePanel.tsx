'use client';
// Note: color editing (4 channels + HSL/RGB/hex picker + harmony +
// GradientBuilder + GradientMixer) lives in ColorPanel (sidebar →
// Design → Color). ParameterBank (7 quick + 7 grouped sliders)
// lives in Inspector → TUNE tab. StylePanel is purely the style
// picker + style-specific UI per docs/SIDEBAR_IA_AUDIT_2026-04-27.md
// §6 dedup.
import { useMemo } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { playUISound } from '@/lib/uiSounds';
import { Randomizer } from './Randomizer';
import { BladePainter } from './BladePainter';
import { ImageScrollPanel } from './ImageScrollPanel';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { CollapsibleSection } from '@/components/shared/CollapsibleSection';
import { ScrubField } from '@/components/shared/ScrubField';
import { MiniGalleryPicker } from '@/components/shared/MiniGalleryPicker';
import { getStyleThumbnail } from '@/lib/styleThumbnails';
import { BLADE_STYLES, STYLE_PARAMS, type StyleParamDef } from './blade-style/styleCatalog';

function StyleParamSlider({
  param,
  value,
  onChange,
}: {
  param: StyleParamDef;
  value: number;
  onChange: (value: number) => void;
}) {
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
      labelClassName="w-24"
      readoutClassName="w-10"
    />
  );
}

// Legacy `StyleDot` removed 2026-04-21 as part of OV9 — the hue preview
// is now folded into the SVG thumbnails rendered by MiniGalleryPicker.

export function StylePanel() {
  const config = useBladeStore((s) => s.config);
  const setStyle = useBladeStore((s) => s.setStyle);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const brightness = useUIStore((s) => s.brightness);
  const setBrightness = useUIStore((s) => s.setBrightness);

  // Build MiniGalleryPicker items from BLADE_STYLES + static thumbnails.
  // Memoized on the shipped catalog (stable identity), so the grid's
  // active-id + click path is the only churn when the user flips styles.
  const styleItems = useMemo(
    () =>
      BLADE_STYLES.map((style) => {
        const entry = getStyleThumbnail(style.id);
        return {
          id: style.id,
          label: style.label,
          thumbnail: entry.thumbnail,
          description: style.desc,
        };
      }),
    [],
  );

  return (
    <div className="space-y-2">
      {/* Style buttons */}
      <CollapsibleSection
        title="Blade Style"
        defaultOpen={true}
        persistKey="StylePanel.blade-style"
        headerAccessory={
          <HelpTooltip text="Choose the base animation style. Each style has a unique visual character and may expose its own tunable parameters below." proffie="StylePtr<...>" />
        }
      >
        <div className="max-h-[420px] overflow-y-auto rounded border border-border-subtle p-1.5">
          {/* OV9: thumbnail-grid picker replaces the prior button list.
              Each style gets a signature SVG thumbnail (static) keyed by
              styleId in lib/styleThumbnails.tsx. Click applies immediately
              (preserving the existing setStyle + SFX behavior). Arrow
              keys + Enter/Space work via the MiniGalleryPicker primitive's
              keyboard-grid nav. StyleDot hue preview is folded into the
              SVG thumbnails' accent-token tint. */}
          <MiniGalleryPicker
            items={styleItems}
            activeId={config.style}
            onSelect={(id) => {
              playUISound('button-click');
              setStyle(id);
              playUISound('success');
            }}
            variant="list"
            ariaLabel="Blade style picker"
          />
        </div>
      </CollapsibleSection>

      {/* Style-Specific Parameters */}
      {STYLE_PARAMS[config.style] && (
        <CollapsibleSection
          title="Style Parameters"
          defaultOpen={true}
          persistKey="StylePanel.style-parameters"
          headerAccessory={
            <HelpTooltip text="Fine-tune the selected style's behavior. These sliders are specific to the current style — switching styles may show different parameters." />
          }
        >
          <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
            {STYLE_PARAMS[config.style].map((param) => (
              <StyleParamSlider
                key={param.key}
                param={param}
                value={(config[param.key] as number | undefined) ?? param.defaultValue}
                onChange={(val) => updateConfig({ [param.key]: val })}
              />
            ))}
            {config.style === 'painted' && <BladePainter />}
            {config.style === 'imageScroll' && <ImageScrollPanel />}
          </div>
        </CollapsibleSection>
      )}

      {/* Core Parameters (brightness, LED count) */}
      <CollapsibleSection
        title="Hardware"
        defaultOpen={false}
        persistKey="StylePanel.hardware"
        headerAccessory={
          <HelpTooltip text="LED brightness and count. These should match your physical blade setup for accurate simulation. See also: Blade Hardware panel for topology and strip config, Power Draw for battery estimates." proffie="MaxLedsPerStrip" />
        }
      >
        <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle">
          <ScrubField
            id="hw-brightness"
            label="Brightness"
            min={10} max={100}
            value={brightness}
            onChange={setBrightness}
            unit="%"
            labelClassName="w-20"
            readoutClassName="w-10"
          />
          <ScrubField
            id="hw-led-count"
            label="LED Count"
            min={36} max={288} step={12}
            value={config.ledCount}
            onChange={(v) => updateConfig({ ledCount: v })}
            labelClassName="w-20"
            readoutClassName="w-10"
          />
        </div>
      </CollapsibleSection>

      {/* Randomizer / Style Generator */}
      <Randomizer />
    </div>
  );
}
