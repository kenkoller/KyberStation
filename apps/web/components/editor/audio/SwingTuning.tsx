'use client';

import { useEffect, useRef, useState } from 'react';
import {
  FONT_SETTINGS,
  FULL_SWING_DEGREES,
  SWING_PRESETS,
  type FontSettingId,
  type FontSettings,
} from '@kyberstation/sound';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { useQueuedDesigns } from '@/hooks/useQueuedDesigns';
import { effectiveSettings, ownSettings } from '@/lib/fontFolderFiles';
import { primaryFontFolder } from '@/lib/fontNames';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';

const SWING: FontSettingId[] = ['sensitivity', 'threshold', 'sharpness', 'volume', 'ducking', 'transition1', 'transition2'];
const EXTRA: FontSettingId[] = ['accentSpeed', 'slash', 'accentVolume', 'accentSharpness', 'accentDucking', 'accentOverlap', 'accentRelease'];
const PLAIN: FontSettingId[] = ['plainSpeed', 'accentVolume', 'accentOverlap', 'accentRelease'];
const LOUDNESS: FontSettingId[] = ['humVolume', 'effectVolume', 'humStart'];

/** One swing of the arm, 0-1 of its way, as a share of the full speed. */
const armSpeed = (progress: number) => Math.sin(Math.PI * progress) ** 2;
const SWING_MS = 900;

const CHART = { width: 240, height: 60, speed: 1000 };

/** Loudness of swing and hum over the speed of the blade. */
function LoudnessChart({ settings }: { settings: FontSettings }) {
  const top = Math.max(1, settings.volume);
  const line = (loudness: (strength: number) => number) =>
    Array.from({ length: 61 }, (_, i) => {
      const speed = (i / 60) * CHART.speed;
      const swings = speed >= settings.threshold;
      const strength = swings ? Math.min(1, speed / settings.sensitivity) ** settings.sharpness : 0;
      return `${((i / 60) * CHART.width).toFixed(1)},${(CHART.height * (1 - loudness(strength) / top)).toFixed(1)}`;
    }).join(' ');
  return (
    <figure className="space-y-1">
      <svg
        viewBox={`0 -2 ${CHART.width} ${CHART.height + 4}`}
        role="img"
        aria-label={`The swing gets as loud as it can at ${settings.sensitivity} degrees per second`}
        className="w-full h-20 bg-bg-deep rounded border border-border-subtle"
        preserveAspectRatio="none"
      >
        <polyline points={line((s) => s * settings.volume)} fill="none" stroke="rgb(var(--accent))" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        <polyline points={line((s) => 1 - (s * settings.ducking) / 100)} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" className="text-text-secondary" />
      </svg>
      <figcaption className="flex justify-between text-ui-xs text-text-secondary">
        <span>
          Slow
        </span>
        <span>
          <span className="text-accent">Solid: swing.</span> Dashed: hum
        </span>
        <span>Fast</span>
      </figcaption>
    </figure>
  );
}

function SettingRow({ id, value, own, onChange, disabled }: { id: FontSettingId; value: number; own: number; onChange: (value: number) => void; disabled?: boolean }) {
  const { label, help, min, max, step, key, file } = FONT_SETTINGS[id];
  const unit = 'unit' in FONT_SETTINGS[id] ? FONT_SETTINGS[id].unit : undefined;
  return (
    <div className="flex flex-wrap items-center gap-x-2 min-h-[24px]">
      <span className="w-44 phone:w-full shrink-0 text-ui-xs text-text-secondary flex items-center gap-1">
        <label htmlFor={`font-${id}`}>{label}</label>
        <HelpTooltip about={label} text={help} proffie={`${key} in ${file}`} />
      </span>
      <input
        id={`font-${id}`}
        type="range"
        min={Math.min(min, own)}
        max={Math.max(max, own)}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 min-w-0 disabled:opacity-50"
      />
      <span className={`w-20 text-right text-ui-xs font-mono ${value === own ? 'text-text-secondary' : 'text-accent'}`}>
        {value}
        {unit ? ` ${unit}` : ''}
      </span>
    </div>
  );
}

/** How a font's swings, hum and effects behave: ProffieOS's settings files in its folder. */
export function SwingTuning({ onOpenFont }: { onOpenFont?: () => void }) {
  const fontName = useAudioFontStore((s) => s.fontName);
  const manifest = useAudioFontStore((s) => s.manifest);
  const extras = useFontExtrasStore((s) => (fontName ? s.fonts[fontName.toLowerCase()] : undefined));
  const tune = useFontExtrasStore((s) => s.tune);
  const resetTuning = useFontExtrasStore((s) => s.resetTuning);
  const presets = useQueuedDesigns();
  const isOn = useBladeStore((s) => s.isOn);
  const muted = useAudioMuteStore((s) => s.muted);
  const swing = useBladeStore((s) => s.motionSim.swing);
  const setMotionSim = useBladeStore((s) => s.setMotionSim);
  const [swinging, setSwinging] = useState(false);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  if (!fontName) {
    return (
      <div className="space-y-2 text-ui-sm text-text-secondary">
        <p>Open a sound font first. Then you can set how its swings, hum and effects behave, and hear it here.</p>
        {onOpenFont && (
          <button
            type="button"
            onClick={onOpenFont}
            className="min-h-[28px] rounded border border-accent-border bg-accent-dim px-3 text-accent transition-colors hover:bg-accent/20"
          >
            Open a sound font
          </button>
        )}
      </div>
    );
  }

  const settings = effectiveSettings(extras);
  const own = ownSettings(extras);
  const tuned = extras?.tuned ?? {};
  const changed = Object.keys(tuned).length > 0;
  const hasPairs = (manifest?.smoothSwingPairs.length ?? 0) > 0;
  // ProffieOS takes the swing of fonts with these names from another file.
  const plecter = manifest?.files.some((f) => /(^|\/)lswing/i.test(f.path)) ?? false;
  const usedBy = presets.filter((p, i) => primaryFontFolder(p.fontName, i).toLowerCase() === fontName.toLowerCase());

  const swingOnce = () => {
    setSwinging(true);
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / SWING_MS);
      setMotionSim({ swing: Math.round(armSpeed(progress) * 100) });
      if (progress < 1) frame.current = requestAnimationFrame(step);
      else setSwinging(false);
    };
    frame.current = requestAnimationFrame(step);
  };

  const rows = (ids: FontSettingId[], disabled?: (id: FontSettingId) => boolean) =>
    ids.map((id) => (
      <SettingRow key={id} id={id} value={settings[id]} own={own[id]} disabled={disabled?.(id)} onChange={(value) => tune(fontName, { [id]: value })} />
    ));
  const card = 'space-y-1.5 bg-bg-surface rounded-panel p-3 border border-border-subtle';
  const heading = 'text-ui-sm text-accent font-semibold';
  const button = 'min-h-[24px] px-2.5 py-1 rounded text-ui-xs border border-border-subtle text-text-secondary hover:text-text-primary disabled:opacity-50';
  const isPreset = (values: Partial<FontSettings>) =>
    Object.entries(values).every(([id, value]) => settings[id as FontSettingId] === value);

  return (
    <div className="space-y-3">
      <p className="text-ui-sm text-text-secondary">
        These go into the font&rsquo;s folder on the SD card. The saber reads them when it loads the font, so you don&rsquo;t have to
        flash anything.
      </p>

      <div className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={button} onClick={swingOnce} disabled={!isOn || swinging}>
            Swing once
          </button>
          <label className="flex flex-1 min-w-[12rem] items-center gap-2 text-ui-xs text-text-secondary">
            Speed
            <input type="range" min={0} max={100} value={swing} disabled={!isOn || swinging} onChange={(e) => setMotionSim({ swing: Number(e.target.value) })} className="flex-1 min-w-0 disabled:opacity-50" />
            <span className="font-mono w-16 text-right">{Math.round((swing / 100) * FULL_SWING_DEGREES)} °/s</span>
          </label>
        </div>
        {(!isOn || muted) && (
          <p className="text-ui-xs text-text-secondary">
            {!isOn ? 'Light the blade to hear it.' : 'The sound is off. Turn it on at the top to hear it.'}
          </p>
        )}
      </div>

      {hasPairs ? (
        <section className={card} aria-label="Swing">
          <h4 className={heading}>Swing</h4>
          {plecter ? (
            <p className="text-ui-xs text-text-secondary">
              This font names its swings lswing and hswing. ProffieOS takes their settings from font_config.txt in the font&rsquo;s
              folder, so they can&rsquo;t be set here.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={button} onClick={() => resetTuning(fontName)} disabled={!changed}>
                  As the font came
                </button>
                {SWING_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.help}
                    aria-pressed={isPreset(preset.values)}
                    className={isPreset(preset.values) ? `${button} !border-accent-border bg-accent-dim !text-accent` : button}
                    onClick={() => tune(fontName, preset.values)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <LoudnessChart settings={settings} />
              {rows(SWING)}
            </>
          )}
        </section>
      ) : (
        <section className={card} aria-label="Swing">
          <h4 className={heading}>Swing</h4>
          <p className="text-ui-xs text-text-secondary">
            This font has single swing sounds only, no matching low and high ones. Each swing plays one of them.
          </p>
          {rows(PLAIN)}
        </section>
      )}

      {hasPairs && (
        <section className={card} aria-label="Extra swing sounds">
          <h4 className={heading}>Extra swing sounds</h4>
          {(manifest?.categories.swing ?? 0) === 0 ? (
            <p className="text-ui-xs text-text-secondary">This font has no swng, swing or slsh files, so there is nothing to play.</p>
          ) : (
            <>
              {rows(EXTRA, (id) => (id !== 'accentSpeed' && settings.accentSpeed === 0) || (plecter && id === 'accentSpeed'))}
              {settings.slash < 20 && settings.accentSpeed > 0 && (
                <p className="text-ui-xs text-text-secondary">
                  {settings.slash} °/s² is so low that nearly every fast swing plays the slash sound. Many fonts come with a small number
                  like this, because older ProffieOS versions measured it differently. Around {FONT_SETTINGS.slash.defaultValue} keeps
                  slashes special.
                </p>
              )}
              <p className="text-ui-xs text-text-secondary">Here you hear the font&rsquo;s swng or swing files. On the saber, a sudden swing plays a slsh file instead, if the font has one.</p>
            </>
          )}
        </section>
      )}

      <section className={card} aria-label="Hum and effects">
        <h4 className={heading}>Hum and effects</h4>
        {rows(LOUDNESS)}
      </section>

      <p className="text-ui-xs text-text-secondary">
        {fontName === 'Imported Font'
          ? 'The browser did not say what this folder is called. Open the font with the folder button or from your library, so the settings land in the right folder.'
          : `Saved for ${fontName}. ${
              usedBy.length > 0
                ? `Used by ${usedBy.map((p) => p.presetName).join(', ')}.`
                : 'No preset in your list uses this font yet.'
            } They travel with the ZIP and with Write to Card on the SD card page. Lines the font already has in these files stay.`}
      </p>
    </div>
  );
}
