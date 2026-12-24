'use client';

// The open sound font: its sounds, how it swings, and effects for listening here.

import { useCallback, useMemo, useState } from 'react';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useAudioMixerStore } from '@/stores/audioMixerStore';
import type { MixerValues } from '@/stores/audioMixerStore';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { TimelinePanel } from '@/components/editor/TimelinePanel';
import { scoreFontForConfig, pairingLabel } from '@/lib/fontPairing';
import {
  MIXER_CONTROLS,
  EFFECT_PRESETS,
  AUDIO_SUBTABS,
  DEFAULT_AUDIO_SUBTAB,
  PREVIEW_ONLY_EFFECTS,
  type AudioSubTab,
} from './audioCatalog';
import { FontSounds } from './FontSounds';
import { SwingTuning } from './SwingTuning';
import { FontChooser } from '@/components/shared/FontChooser';

// ─── Component ─────────────────────────────────────────────────────────

export function AudioColumnB(): JSX.Element {
  const [activeSubTab, setActiveSubTab] = useState<AudioSubTab>(DEFAULT_AUDIO_SUBTAB);

  const fontName = useAudioFontStore((s) => s.fontName);
  const manifest = useAudioFontStore((s) => s.manifest);
  const warnings = useAudioFontStore((s) => s.warnings);
  const clearFont = useAudioFontStore((s) => s.clearFont);
  const libraryHandle = useAudioFontStore((s) => s.libraryHandle);
  const setLibraryHandle = useAudioFontStore((s) => s.setLibraryHandle);

  // Mixer store wiring.
  const mixerValues = useAudioMixerStore((s) => s.mixerValues);
  const activePreset = useAudioMixerStore((s) => s.activePresetId);
  const setMixerValue = useAudioMixerStore((s) => s.setMixerValue);
  const applyPreset = useAudioMixerStore((s) => s.applyPreset);

  // Pairing score for the loaded font + active preset config.
  const bladeConfig = useBladeStore((s) => s.config);
  const pairingScore = useMemo(() => {
    if (!fontName) return 0;
    return scoreFontForConfig(fontName, {
      style: bladeConfig.style,
      ignition: bladeConfig.ignition,
      baseColor: bladeConfig.baseColor,
      name: bladeConfig.name,
    }).score;
  }, [
    fontName,
    bladeConfig.style,
    bladeConfig.ignition,
    bladeConfig.baseColor,
    bladeConfig.name,
  ]);
  const pairing = pairingLabel(pairingScore);

  const hasFileSystemAccess =
    typeof window !== 'undefined' && 'showDirectoryPicker' in window;

  const handlePickLibrary = useCallback(async () => {
    if (!hasFileSystemAccess) return;
    try {
      const handle = await (
        window as unknown as {
          showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>;
        }
      ).showDirectoryPicker();
      await setLibraryHandle(handle);
      setTimeout(() => {
        useAudioFontStore.getState().scanLibrary();
      }, 100);
    } catch {
      // User cancelled the picker — no-op.
    }
  }, [hasFileSystemAccess, setLibraryHandle]);

  const handleMixerChange = useCallback(
    (id: keyof MixerValues, value: number) => {
      setMixerValue(id, value);
    },
    [setMixerValue],
  );

  const chooser = (
    <div className="space-y-3">
      <FontChooser key={fontName} />
      {!libraryHandle && hasFileSystemAccess && (
        <div className="flex flex-wrap items-center gap-2 text-ui-sm text-text-secondary">
          <span>Do you have many fonts?</span>
          <button
            type="button"
            onClick={handlePickLibrary}
            className="min-h-[28px] rounded-interactive border border-border-subtle px-2.5 text-text-secondary transition-colors hover:text-text-primary"
          >
            Keep them all in the list
          </button>
          <HelpTooltip about="your font folder" text="Choose the folder that holds your sound fonts, one folder each. KyberStation looks through them, says which are complete, and lists them on this page. Your browser remembers the folder. The files stay on your computer." />
        </div>
      )}
      {!libraryHandle && !hasFileSystemAccess && (
        <p className="text-ui-xs text-text-secondary">
          Chrome and Edge on a computer can also keep a whole folder of fonts in the list. In Brave, turn on{' '}
          <code className="font-mono">brave://flags/#file-system-access-api</code> first.
        </p>
      )}
    </div>
  );

  // ─── Render ────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full" data-testid="audio-column-b">
      {/* Sticky header — loaded font name + clear + pairing badge. */}
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <div className="flex items-baseline gap-3">
          <h3 className="font-mono uppercase text-ui-sm tracking-[0.10em] text-text-primary">
            {fontName ? fontName : 'No font loaded'}
          </h3>
          {fontName && manifest && (
            <span className="text-ui-xs text-text-muted truncate">
              {manifest.files.length} file
              {manifest.files.length === 1 ? '' : 's'}
              {manifest.smoothSwingPairs.length > 0 &&
                ` · ${manifest.smoothSwingPairs.length} SmoothSwing`}
            </span>
          )}
          {fontName && pairing.tag !== 'neutral' && (
            <span
              className="ml-auto text-ui-xs uppercase tracking-wider font-mono px-1.5 py-0.5 rounded shrink-0"
              style={{
                color: pairing.color,
                background: pairing.color
                  .replace('rgb(', 'rgba(')
                  .replace(')', ' / 0.12)'),
                border: `1px solid ${pairing.color
                  .replace('rgb(', 'rgba(')
                  .replace(')', ' / 0.35)')}`,
              }}
              title="A guess from the font’s name and your blade’s color and style"
            >
              {pairing.label}
            </span>
          )}
          {fontName && (
            <button
              onClick={() => clearFont()}
              className="ml-auto text-ui-xs px-1.5 py-0.5 rounded border border-border-subtle text-text-muted hover:text-text-secondary"
              aria-label="Clear loaded sound font"
            >
              Clear
            </button>
          )}
        </div>
      </header>

      {/* Sub-tab bar — events / mixer / presets / sequencer. */}
      <nav
        className="px-3 py-2 border-b border-border-subtle bg-bg-deep/30 shrink-0"
        role="tablist"
        aria-label="Audio editor section"
      >
        <div className="flex gap-1.5 flex-wrap">
          {AUDIO_SUBTABS.map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                data-help={tab.help}
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.id)}
                className={[
                  'px-2.5 py-1 rounded text-ui-sm border transition-colors',
                  isActive
                    ? 'border-accent bg-accent-dim text-accent'
                    : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light',
                ].join(' ')}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Scrolling body. */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
        {(activeSubTab === 'mixer' || activeSubTab === 'presets') && (
          <p className="text-ui-xs text-text-secondary">{PREVIEW_ONLY_EFFECTS}</p>
        )}

        {/* ── Events ──────────────────────────────────────────────── */}
        {activeSubTab === 'events' && (
          <div className="space-y-4">
            {/* Decode warnings. */}
            {warnings.length > 0 && (
              <div
                className="rounded-panel p-2.5 border"
                style={{
                  background: 'rgb(var(--status-warn) / 0.1)',
                  borderColor: 'rgb(var(--status-warn) / 0.3)',
                }}
              >
                <h4
                  className="text-ui-sm uppercase tracking-widest font-semibold mb-1"
                  style={{ color: 'rgb(var(--status-warn))' }}
                >
                  Warnings
                </h4>
                <div className="space-y-0.5 max-h-[80px] overflow-y-auto">
                  {warnings.slice(0, 10).map((w, i) => (
                    <div
                      key={i}
                      className="text-ui-sm"
                      style={{ color: 'rgb(var(--status-warn) / 0.85)' }}
                    >
                      {w}
                    </div>
                  ))}
                  {warnings.length > 10 && (
                    <div
                      className="text-ui-sm"
                      style={{ color: 'rgb(var(--status-warn) / 0.55)' }}
                    >
                      +{warnings.length - 10} more
                    </div>
                  )}
                </div>
              </div>
            )}

            {fontName && <FontSounds onSwings={() => setActiveSubTab('swing')} />}
            {fontName ? (
              <details className="rounded-panel border border-border-subtle bg-bg-surface p-3">
                <summary className="min-h-[24px] cursor-pointer text-ui-sm font-semibold text-text-primary">Open another font</summary>
                <div className="mt-2">{chooser}</div>
              </details>
            ) : (
              chooser
            )}
          </div>
        )}

        {/* ── EQ / Effects mixer ─────────────────────────────────── */}
        {activeSubTab === 'mixer' && (
          <div className="space-y-4">
            {/* EQ section. */}
            <div>
              <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
                Equalizer
                <HelpTooltip about="Equalizer" text="Bass, middle and treble of what you hear here. The saber plays the sound files as they are, so this changes nothing on it." />
              </h4>
              <div className="space-y-2 bg-bg-surface rounded-panel p-3 border border-border-subtle">
                {MIXER_CONTROLS.filter((c) => c.category === 'eq').map((ctrl) => (
                  <div key={ctrl.id} className="flex items-center gap-2">
                    <label
                      htmlFor={`eq-${ctrl.id}`}
                      className="text-ui-sm text-text-secondary w-12"
                    >
                      {ctrl.label}
                    </label>
                    <input
                      id={`eq-${ctrl.id}`}
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={mixerValues[ctrl.id] ?? ctrl.default}
                      onChange={(e) =>
                        handleMixerChange(ctrl.id, Number(e.target.value))
                      }
                      className="flex-1"
                    />
                    <span className="text-ui-sm text-text-muted font-mono w-14 text-right">
                      {(mixerValues[ctrl.id] ?? ctrl.default) > 0 ? '+' : ''}
                      {mixerValues[ctrl.id] ?? ctrl.default}
                      {ctrl.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Effects section. */}
            <div>
              <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
                Effects
                <HelpTooltip about="Effects" text="Try the font with distortion, echo or reverb. For listening here only: the saber plays the sound files as they are." />
              </h4>
              <div className="space-y-2 bg-bg-surface rounded-panel p-3 border border-border-subtle">
                {MIXER_CONTROLS.filter((c) => c.category === 'effects').map(
                  (ctrl) => (
                    <div key={ctrl.id} className="flex items-center gap-2">
                      <label
                        htmlFor={`fx-${ctrl.id}`}
                        className="text-ui-sm text-text-secondary w-16 shrink-0"
                      >
                        {ctrl.label}
                      </label>
                      <input
                        id={`fx-${ctrl.id}`}
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={mixerValues[ctrl.id] ?? ctrl.default}
                        onChange={(e) =>
                          handleMixerChange(ctrl.id, Number(e.target.value))
                        }
                        className="flex-1"
                      />
                      <span className="text-ui-sm text-text-muted font-mono w-12 text-right">
                        {mixerValues[ctrl.id] ?? ctrl.default}
                        {ctrl.unit}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </div>

            {/* Master section. */}
            <div>
              <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
                Master
                <HelpTooltip
                  about="Master"
                  text="How loud the preview is. The saber's own volume is on the SD card and code pages."
                />
              </h4>
              <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle">
                {MIXER_CONTROLS.filter((c) => c.category === 'master').map(
                  (ctrl) => (
                    <div key={ctrl.id} className="flex items-center gap-2">
                      <label
                        htmlFor={`master-${ctrl.id}`}
                        className="text-ui-sm text-text-secondary w-12"
                      >
                        {ctrl.label}
                      </label>
                      <input
                        id={`master-${ctrl.id}`}
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={mixerValues[ctrl.id] ?? ctrl.default}
                        onChange={(e) =>
                          handleMixerChange(ctrl.id, Number(e.target.value))
                        }
                        className="flex-1"
                      />
                      <span className="text-ui-sm text-text-muted font-mono w-12 text-right">
                        {mixerValues[ctrl.id] ?? ctrl.default}
                        {ctrl.unit}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'swing' && <SwingTuning onOpenFont={() => setActiveSubTab('events')} />}

        {/* ── Effect chain presets ───────────────────────────────── */}
        {activeSubTab === 'presets' && (
          <div className="space-y-3">
            <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1">
              Effect sets
              <HelpTooltip about="Effect sets" text="Settings for the equalizer and the effects together. One click sets all of them, and you can adjust each one after. For listening here only." />
            </h4>
            <div className="grid grid-cols-1 gap-2">
              {EFFECT_PRESETS.map((preset) => {
                const isActive = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset.id)}
                    className={[
                      'text-left px-3 py-2.5 rounded text-ui-xs transition-colors border',
                      isActive
                        ? 'border-accent bg-accent-dim text-accent'
                        : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light',
                    ].join(' ')}
                  >
                    <div className="font-medium">{preset.label}</div>
                    <div className="text-ui-sm text-text-muted mt-0.5">
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active effects summary. */}
            <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle">
              <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2">
                What is changed now
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {MIXER_CONTROLS.filter((c) => {
                  const val = mixerValues[c.id] ?? c.default;
                  return val !== c.default;
                }).map((ctrl) => (
                  <span
                    key={ctrl.id}
                    className="px-2 py-0.5 rounded-full bg-accent-dim text-accent text-ui-sm border border-accent/30"
                  >
                    {ctrl.label}: {mixerValues[ctrl.id]}
                    {ctrl.unit}
                  </span>
                ))}
                {MIXER_CONTROLS.every(
                  (c) => (mixerValues[c.id] ?? c.default) === c.default,
                ) && (
                  <span className="text-ui-sm text-text-muted">
                    Nothing: you hear the font as it is
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Sequencer (legacy TimelinePanel) ────────────────────── */}
        {activeSubTab === 'sequencer' && (
          <div>
            <TimelinePanel />
          </div>
        )}
      </div>
    </div>
  );
}
