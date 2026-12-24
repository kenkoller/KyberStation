'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { FONT_SETTINGS } from '@kyberstation/sound';
import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import { activeCard } from '@/lib/activeCard';
import { effectiveSettings } from '@/lib/fontFolderFiles';
import { primaryFontFolder, sanitizeFontName } from '@/lib/fontNames';
import { resolveProp } from '@/lib/propFiles';
import { ALL_SABERS, setUpSaber, type SaberId } from '@/lib/saberPaths';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';
import { useUIStore } from '@/stores/uiStore';
import type { SaberProfile, CardPresetEntry } from '@/stores/saberProfileStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { estimateTotal, formatBytes, CARD_SIZES, BladeEngine } from '@kyberstation/engine';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import { CARD_TEMPLATES } from '@kyberstation/presets';
import type { CardTemplate } from '@kyberstation/presets';
import { BoardClashNote } from '@/components/shared/BoardClashNote';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { downloadCardTemplate, readCardTemplateFile } from '@/lib/bladeConfigIO';
import { playUISound } from '@/lib/uiSounds';
import { toast } from '@/lib/toastManager';
import { useModalDialog } from '@/hooks/useModalDialog';
import { ignitionName, retractionName, styleOf } from '@/lib/designNames';

// ─── Helpers ───

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
}

/**
 * Derive the "representative" config for a saber profile — the active card
 * config's first entry, falling back to the current editor config if none.
 */
function getRepresentativeConfig(profile: SaberProfile, fallback: BladeConfig): BladeConfig {
  const activeConfig = profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0];
  if (activeConfig && activeConfig.entries.length > 0) return activeConfig.entries[0].config;
  return fallback;
}

/** The font folder of the first preset on the profile's card. */
function firstFontFolder(profile: SaberProfile): string | undefined {
  const font = activeCard(profile)?.entries[0]?.fontName;
  return font ? primaryFontFolder(font, 0) : undefined;
}

// ─── Mini-Blade Hero (co-located) ───

/**
 * Compact live blade preview driven by a specific BladeConfig. Mirrors the
 * shape of <LandingBladeHero> but sized ~100×300 and colour-locked to the
 * passed config rather than rotating through presets. Used in the
 * SaberProfileManager character-sheet hero.
 */
const MINI_CANVAS_W = 36;
const MINI_CANVAS_H = 540;
const HERO_BLADE_H = 96;

function ProfileHeroBlade({ config }: { config: BladeConfig }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const configRef = useRef<BladeConfig>(config);
  configRef.current = config;

  // Re-ignite when base colour changes so the halo matches the new saber
  const colorKey = `${config.baseColor.r},${config.baseColor.g},${config.baseColor.b}`;

  useEffect(() => {
    const engine = new BladeEngine();
    engine.ignite(configRef.current);

    // Warm up to steady-state before first paint
    const FRAME_DT = 16;
    const warmupFrames = Math.ceil((configRef.current.ignitionMs ?? 300) / FRAME_DT) + 8;
    for (let i = 0; i < warmupFrames; i++) {
      engine.update(FRAME_DT, configRef.current);
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    if (!canvas || !ctx) return;

    let cancelled = false;
    let lastTime = performance.now();

    const drawPixels = () => {
      const c = canvasRef.current;
      if (!c) return;
      const cx = c.getContext('2d');
      if (!cx) return;
      const pixels = engine.getPixels();
      const count = pixels.length / 3;
      cx.clearRect(0, 0, MINI_CANVAS_W, MINI_CANVAS_H);
      const sliceH = MINI_CANVAS_H / count;
      for (let i = 0; i < count; i++) {
        const off = i * 3;
        const r = pixels[off], g = pixels[off + 1], b = pixels[off + 2];
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (lum < 8) continue;
        cx.fillStyle = `rgb(${r},${g},${b})`;
        cx.fillRect(0, MINI_CANVAS_H - (i + 1) * sliceH, MINI_CANVAS_W, sliceH + 0.5);
      }
    };

    drawPixels();

    const tick = (time: number) => {
      if (cancelled) return;
      const dt = Math.min(48, time - lastTime);
      lastTime = time;
      engine.update(dt, configRef.current);
      drawPixels();
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);

    return () => {
      cancelled = true;
    };
    // Rebuild engine when colour changes so ignition matches
  }, [colorKey]);

  const accentCss = `rgb(${config.baseColor.r | 0},${config.baseColor.g | 0},${config.baseColor.b | 0})`;

  return (
    <div className="relative shrink-0" aria-hidden="true" style={{ width: 40, height: HERO_BLADE_H }}>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 50% 75% at center, ${accentCss} 0%, transparent 70%)`,
          opacity: 0.3,
          filter: 'blur(24px)',
        }}
      />
      <canvas
        ref={canvasRef}
        width={MINI_CANVAS_W}
        height={MINI_CANVAS_H}
        className="relative block mx-auto rounded-full"
        style={{
          width: 4,
          height: HERO_BLADE_H,
          filter: `drop-shadow(0 0 6px ${accentCss}) drop-shadow(0 0 16px ${accentCss})`,
        }}
      />
    </div>
  );
}

// ─── Flat Section Header (Linear / LayerStack register) ───

function SectionHeader({ label, help }: { label: string; help?: string }) {
  return (
    <h4 className="text-ui-xs text-text-muted uppercase tracking-wider mb-2 flex items-center gap-1 section-header">
      {label}
      {help && <HelpTooltip about={label} text={help} />}
    </h4>
  );
}

// ─── Labelled Data Row (chrome=Inter label, value=JBM) ───

function DataRow({ label, value, mono = true }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 border-b border-border-subtle/40 last:border-b-0">
      <span className="text-ui-xs text-text-muted shrink-0">{label}</span>
      <span className={`text-ui-xs text-text-primary text-right truncate ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value}
      </span>
    </div>
  );
}

// ─── Profile Tab Strip (compact switcher) ───

function ProfileTabStrip({
  profiles,
  activeProfileId,
  onSwitch,
}: {
  profiles: SaberProfile[];
  activeProfileId: string | null;
  onSwitch: (id: string) => void;
}) {
  if (profiles.length === 0) return null;
  return (
    <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Saber profiles">
      {profiles.map((p) => {
        const isActive = p.id === activeProfileId;
        return (
          <button
            key={p.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onSwitch(p.id)}
            className={`px-2 py-1 rounded text-ui-xs font-medium border transition-colors ${
              isActive
                ? 'bg-accent-dim border-accent-border text-accent'
                : 'border-border-subtle text-text-muted hover:text-text-primary'
            }`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

// ─── Character-Sheet Hero ───

/**
 * Inline-rename heading for the profile name. Click → input prefilled +
 * select-all-on-focus; Enter or blur saves; Escape cancels. Preserves
 * the JBM Bold ceremonial scale (`clamp(22px, 3vw, 36px)`) on both
 * the display + edit surfaces so width doesn't pop on swap.
 */
function ProfileNameHeading({ profile }: { profile: SaberProfile }) {
  const renameProfile = useSaberProfileStore((s) => s.renameProfile);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.name);

  // Keep draft in sync if the user switches profiles or another surface
  // edits the name while we're not in edit mode (rare but cheap to do).
  useEffect(() => {
    if (!editing) setDraft(profile.name);
  }, [profile.name, editing]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== profile.name) {
      renameProfile(profile.id, trimmed);
    } else {
      // Revert draft to current name on empty / unchanged commit so the
      // next edit-open shows the canonical value, not the user's blank.
      setDraft(profile.name);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            setDraft(profile.name);
            setEditing(false);
          }
        }}
        aria-label="Rename saber profile"
        maxLength={100}
        className="w-full font-mono font-bold text-text-primary leading-tight tracking-tight bg-bg-deep border border-accent-border rounded px-1 outline-none"
        style={{ fontSize: 'clamp(22px, 3vw, 36px)', letterSpacing: '-0.02em' }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title={`${profile.name}: click to rename`}
      aria-label={`Rename ${profile.name}`}
      className="font-mono font-bold text-text-primary leading-tight tracking-tight break-words text-left w-full hover:text-accent transition-colors cursor-text bg-transparent border-0 p-0"
      style={{ fontSize: 'clamp(22px, 3vw, 36px)', letterSpacing: '-0.02em' }}
    >
      {profile.name}
    </button>
  );
}

function ProfileHero({
  profile,
  representativeConfig,
}: {
  profile: SaberProfile;
  representativeConfig: BladeConfig;
}) {
  // Use the profile name as-is; the JBM Bold ceremonial scale lives in the class
  return (
    <div className="flex items-stretch gap-4 py-1">
      {/* Mini live blade preview (left) */}
      <ProfileHeroBlade config={representativeConfig} />

      {/* Profile identity block (right) */}
      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <ProfileNameHeading profile={profile} />
        {profile.chassisType && (
          <div className="text-ui-sm text-text-secondary font-mono mt-1 truncate">
            {profile.chassisType}
          </div>
        )}
        <div className="flex items-center gap-3 mt-2 text-ui-xs text-text-muted font-mono tabular-nums flex-wrap">
          <span>{profile.boardType}</span>
          <span aria-hidden="true">·</span>
          <span>{profile.cardSize}</span>
          <span aria-hidden="true">·</span>
          <span>
            {(() => {
              const cc = profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0];
              const count = cc?.entries.length ?? 0;
              return `${count} preset${count !== 1 ? 's' : ''}`;
            })()}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Workbench-Private Metadata (Notes + Description) ───

/**
 * Two collapsible textareas surfaced under the hero: a short `notes`
 * field and a long-form `description`. Auto-saves on blur via
 * `setProfileMeta`. Both are workbench-private — they NEVER ship in
 * Kyber Code share URLs or generated config.h output, only in
 * localStorage + JSON profile export/import.
 */
function ProfileMetaBlock({ profile }: { profile: SaberProfile }) {
  const setProfileMeta = useSaberProfileStore((s) => s.setProfileMeta);
  const [notesDraft, setNotesDraft] = useState(profile.notes);
  const [descDraft, setDescDraft] = useState(profile.description);
  const [savedHint, setSavedHint] = useState<'notes' | 'description' | null>(null);

  // Re-sync drafts on profile switch — `profile.id` change means the
  // user moved to a different saber and we should show its values.
  useEffect(() => {
    setNotesDraft(profile.notes);
    setDescDraft(profile.description);
    setSavedHint(null);
  }, [profile.id, profile.notes, profile.description]);

  const flashSaved = (which: 'notes' | 'description') => {
    setSavedHint(which);
    setTimeout(() => setSavedHint((cur) => (cur === which ? null : cur)), 1500);
  };

  const commitNotes = () => {
    if (notesDraft !== profile.notes) {
      setProfileMeta(profile.id, { notes: notesDraft });
      flashSaved('notes');
    }
  };
  const commitDescription = () => {
    if (descDraft !== profile.description) {
      setProfileMeta(profile.id, { description: descDraft });
      flashSaved('description');
    }
  };

  return (
    <div className="space-y-3 pt-3">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <h5 className="text-ui-xs text-text-muted uppercase tracking-wider section-header">
          Your notes
        </h5>
        <span className="text-ui-xs text-text-muted italic">
          Private: they stay in this browser
        </span>
      </div>

      {/* Short notes (existing field, surfaced inline) */}
      <div className="space-y-1">
        <label
          htmlFor={`profile-notes-${profile.id}`}
          className="text-ui-xs text-text-muted flex items-center justify-between"
        >
          <span>Notes</span>
          {savedHint === 'notes' && (
            <span className="text-ui-xs text-accent" aria-live="polite">Saved</span>
          )}
          <span className="text-ui-xs text-text-muted font-mono tabular-nums">
            {notesDraft.length}/2000
          </span>
        </label>
        <textarea
          id={`profile-notes-${profile.id}`}
          value={notesDraft}
          onChange={(e) => setNotesDraft(e.target.value.slice(0, 2000))}
          onBlur={commitNotes}
          rows={2}
          maxLength={2000}
          placeholder="Bass speaker, crystal chamber, where you bought it..."
          className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary placeholder:text-text-muted resize-y"
        />
      </div>

      {/* Long-form description */}
      <div className="space-y-1">
        <label
          htmlFor={`profile-description-${profile.id}`}
          className="text-ui-xs text-text-muted flex items-center justify-between"
        >
          <span>Description</span>
          {savedHint === 'description' && (
            <span className="text-ui-xs text-accent" aria-live="polite">Saved</span>
          )}
          <span className="text-ui-xs text-text-muted font-mono tabular-nums">
            {descDraft.length}/2000
          </span>
        </label>
        <textarea
          id={`profile-description-${profile.id}`}
          value={descDraft}
          onChange={(e) => setDescDraft(e.target.value.slice(0, 2000))}
          onBlur={commitDescription}
          rows={4}
          maxLength={2000}
          placeholder="The story of this saber, how it was built, who made its fonts..."
          className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary placeholder:text-text-muted resize-y"
        />
      </div>
    </div>
  );
}

// ─── Character-Sheet Category Blocks ───

function BladeSpecsBlock({ profile, config }: { profile: SaberProfile; config: BladeConfig }) {
  const stripType = (config as BladeConfig & { stripType?: string }).stripType ?? 'single';
  return (
    <section className="space-y-1">
      <SectionHeader label="First preset" help="The first preset of the list above, in numbers." />
      <div>
        <DataRow label="LED Count" value={config.ledCount} />
        <DataRow label="Strip" value={stripType} mono={false} />
        <DataRow label="Ignition" value={`${ignitionName(config.ignition)}, ${config.ignitionMs} ms`} />
        <DataRow label="Retraction" value={`${retractionName(config.retraction)}, ${config.retractionMs} ms`} />
        <DataRow label="Shimmer" value={(config.shimmer * 100).toFixed(0) + '%'} />
        <DataRow label="Board" value={profile.boardType} mono={false} />
      </div>
      <BoardClashNote />
    </section>
  );
}

function ButtonMapBlock({ profile }: { profile: SaberProfile }) {
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  const { prop, header } = resolveProp({}, profile.hardwareProfileId ? hardwareProfileById(profile.hardwareProfileId) : undefined);
  return (
    <section className="space-y-1">
      <SectionHeader label="Button Map" help="What buttons and gestures do. On a Proffieboard the prop file decides that: this is the usual one for this saber, and the Buttons & Gestures page can pick another." />
      {profile.boardType.includes('Proffie') && <DataRow label="Usual prop" value={prop?.label ?? header} mono={false} />}
      <button type="button" onClick={() => setActiveSection('gesture-controls')} className="min-h-[24px] text-ui-xs underline text-accent">
        See what the buttons do
      </button>
    </section>
  );
}

function EquippedStyleBlock({ config }: { config: BladeConfig }) {
  const swatch = (label: string, c: RGB | undefined) => {
    if (!c) return null;
    const hex = rgbToHex(c.r, c.g, c.b);
    return (
      <div className="flex items-center gap-2 py-1">
        <span
          className="w-3 h-3 rounded-sm shrink-0 border border-white/10"
          style={{ backgroundColor: hex }}
          aria-hidden="true"
        />
        <span className="text-ui-xs text-text-muted w-14 shrink-0">{label}</span>
        <span className="text-ui-xs text-text-primary font-mono tabular-nums">{hex.toUpperCase()}</span>
      </div>
    );
  };
  return (
    <section className="space-y-1">
      <SectionHeader label="Equipped Style" help="The style and colors of the design open right now." />
      <div>
        <DataRow label="Style" value={styleOf(config)} mono={false} />
        {config.name && <DataRow label="Preset" value={config.name} mono={false} />}
        <div className="mt-2 space-y-0">
          {swatch('Base', config.baseColor)}
          {swatch('Clash', config.clashColor)}
          {swatch('Lockup', config.lockupColor)}
          {swatch('Blast', config.blastColor)}
        </div>
      </div>
    </section>
  );
}

function EquippedFontBlock({ profile }: { profile: SaberProfile }) {
  const fontName = useAudioFontStore((s) => s.fontName);
  const activeConfig = profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0];
  const firstPresetFont = activeConfig?.entries[0]?.fontName;
  const fonts = new Set(activeConfig?.entries.map((e, i) => primaryFontFolder(e.fontName, i).toLowerCase())).size;
  return (
    <section className="space-y-1">
      <SectionHeader label="Sound fonts" help="The font you hear in the preview, and the ones this saber’s presets use. Each preset has its own font, set in the preset list." />
      <div>
        <DataRow label="In the preview" value={fontName ?? <span className="text-text-muted italic">none</span>} />
        <DataRow label="First preset" value={firstPresetFont ?? <span className="text-text-muted italic">n/a</span>} />
        <DataRow label="On the card" value={`${fonts} font${fonts === 1 ? '' : 's'}`} />
      </div>
    </section>
  );
}

function SmoothSwingBlock({ folder }: { folder: string | undefined }) {
  const extras = useFontExtrasStore((s) => (folder ? s.fonts[folder.toLowerCase()] : undefined));
  const settings = effectiveSettings(extras);
  const shown = ['sensitivity', 'threshold', 'sharpness', 'volume'] as const;
  return (
    <section className="space-y-1">
      <SectionHeader label="Swing sound" help="How the first preset's font reacts to swings. Change it on the Audio page, under Swing and hum." />
      <div>
        {shown.map((id) => (
          <DataRow
            key={id}
            label={FONT_SETTINGS[id].label}
            value={extras?.tuned[id] === undefined && !extras?.own ? <span className="text-text-muted italic">from the font</span> : settings[id]}
          />
        ))}
      </div>
    </section>
  );
}

// ─── Character Sheet Actions ───

function CharacterSheetActions({
  onCopyPresets,
  onDuplicate,
  onExport,
  onDelete,
}: {
  onCopyPresets: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      <button
        onClick={onCopyPresets}
        className="px-2 py-1 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
        title="Copy presets to another of your sabers"
      >
        Copy presets…
      </button>
      <button
        onClick={onDuplicate}
        className="px-2 py-1 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
        title="Make a second saber with the same settings and presets"
      >
        Duplicate
      </button>
      <button
        onClick={onExport}
        className="px-2 py-1 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
        title="Save this saber as a file, as a backup or for another computer. This is not the file for your SD card."
      >
        Save as file
      </button>
      <button
        onClick={onDelete}
        className="px-2 py-1 rounded text-ui-xs border border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light transition-colors"
        title="Remove this saber and its presets from the app"
      >
        Delete
      </button>
    </div>
  );
}

// ─── Storage Bar (inline for character sheet) ───

function ProfileStorageBar({ profile }: { profile: SaberProfile }) {
  const budget = useMemo(() => {
    const activeConfig = profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0];
    const entries = activeConfig?.entries ?? profile.presetEntries;
    const fontNames = entries.map((e) => e.fontName);
    return estimateTotal({
      cardSize: profile.cardSize,
      fontNames: fontNames.length > 0 ? fontNames : ['Default'],
      presetCount: Math.max(entries.length, 1),
    });
  }, [profile]);

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between">
        <span className="text-ui-xs text-text-muted uppercase tracking-wider">SD Card</span>
        <span className="text-ui-xs font-mono tabular-nums text-text-primary">
          {formatBytes(budget.totalBytes)} / {profile.cardSize}
        </span>
      </div>
      <div
        className="h-1.5 bg-bg-deep rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(budget.usagePercent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`SD card usage for ${profile.name}`}
      >
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${Math.min(100, budget.usagePercent)}%`,
            backgroundColor: budget.usagePercent >= 90 ? 'rgb(var(--status-error))' :
              budget.usagePercent >= 75 ? 'rgb(var(--status-warn))' : 'rgb(var(--status-ok))',
          }}
        />
      </div>
    </div>
  );
}

// ─── Card Config Quick-Switch ───

function CardConfigSwitcher({
  profile,
}: {
  profile: SaberProfile;
}) {
  const addCardConfig = useSaberProfileStore((s) => s.addCardConfig);
  const deleteCardConfig = useSaberProfileStore((s) => s.deleteCardConfig);
  const renameCardConfig = useSaberProfileStore((s) => s.renameCardConfig);
  const duplicateCardConfig = useSaberProfileStore((s) => s.duplicateCardConfig);
  const setActiveCardConfig = useSaberProfileStore((s) => s.setActiveCardConfig);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {profile.cardConfigs.map((cc) => (
        <div key={cc.id} className="flex items-center">
          {renamingId === cc.id ? (
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => { renameCardConfig(profile.id, cc.id, renameValue || cc.name); setRenamingId(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenamingId(null); }}
              className="bg-bg-deep text-ui-xs text-text-primary px-2 py-0.5 rounded border border-accent-border w-24"
            />
          ) : (
            <button
              onClick={() => setActiveCardConfig(profile.id, cc.id)}
              onDoubleClick={() => { setRenamingId(cc.id); setRenameValue(cc.name); }}
              className={`px-2 py-0.5 rounded text-ui-xs font-medium transition-colors border ${
                cc.id === profile.activeCardConfigId
                  ? 'bg-accent-dim border-accent-border text-accent'
                  : 'border-border-subtle text-text-muted hover:text-text-secondary'
              }`}
              title="Show this list and export it. Double-click to rename it."
            >
              {cc.name} ({cc.entries.length})
            </button>
          )}
        </div>
      ))}
      <button
        onClick={() => addCardConfig(profile.id, `List ${profile.cardConfigs.length + 1}`)}
        className="px-1.5 py-0.5 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-accent hover:border-accent/40 transition-colors"
        title="A second list of presets for the same saber, for example one for a convention"
      >
        + List
      </button>
      {profile.cardConfigs.length > 1 && profile.activeCardConfigId && (
        <>
          <button
            onClick={() => duplicateCardConfig(profile.id, profile.activeCardConfigId)}
            className="px-1.5 py-0.5 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-text-secondary transition-colors"
            title="Make a copy of the list shown here"
          >
            Copy list
          </button>
          <button
            onClick={() => deleteCardConfig(profile.id, profile.activeCardConfigId)}
            className="px-1.5 py-0.5 rounded text-ui-xs border border-border-subtle text-text-muted transition-colors"
            style={{ ['--danger-color' as string]: 'rgb(var(--status-error))' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'rgb(var(--status-error))';
              e.currentTarget.style.borderColor = 'rgb(var(--status-error) / 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '';
              e.currentTarget.style.borderColor = '';
            }}
            title="Delete the list shown here, with its presets"
          >
            Delete list
          </button>
        </>
      )}
    </div>
  );
}

// ─── Card Preset Entry Row ───

function CardEntryRow({
  entry,
  index,
  profileId,
  configId,
  totalCount,
}: {
  entry: CardPresetEntry;
  index: number;
  profileId: string;
  configId: string;
  totalCount: number;
}) {
  const removeCardEntry = useSaberProfileStore((s) => s.removeCardEntry);
  const updateCardEntry = useSaberProfileStore((s) => s.updateCardEntry);
  const reorderCardEntries = useSaberProfileStore((s) => s.reorderCardEntries);
  const [editingName, setEditingName] = useState(false);
  const [editingFont, setEditingFont] = useState(false);

  const hex = rgbToHex(entry.config.baseColor.r, entry.config.baseColor.g, entry.config.baseColor.b);

  const sourceBadge = entry.source.type === 'builtin' ? 'Built-in' :
    entry.source.type === 'custom' ? 'Custom' : 'Inline';

  return (
    <div
      tabIndex={0}
      role="option"
      aria-roledescription="draggable item"
      aria-label={`Preset ${index + 1}: ${entry.presetName}`}
      onKeyDown={(e) => {
        if (e.altKey && e.key === 'ArrowUp' && index > 0) {
          e.preventDefault();
          reorderCardEntries(profileId, configId, index, index - 1);
        } else if (e.altKey && e.key === 'ArrowDown' && index < totalCount - 1) {
          e.preventDefault();
          reorderCardEntries(profileId, configId, index, index + 1);
        }
      }}
      className="group flex items-center gap-2 px-2 py-1.5 rounded border border-border-subtle hover:border-border-light transition-colors"
    >
      {/* Position */}
      <span className="text-ui-xs text-text-muted tabular-nums w-4 text-right shrink-0">{index + 1}.</span>

      {/* Color swatch */}
      <span className="w-3 h-3 rounded-sm shrink-0 border border-white/10" style={{ backgroundColor: hex }} />

      {/* Name + Font — click name to rename (matches profile-rename pattern) */}
      <div className="flex-1 min-w-0">
        {editingName ? (
          <input
            autoFocus
            defaultValue={entry.presetName}
            maxLength={100}
            aria-label="Rename card preset"
            className="w-full bg-bg-deep text-ui-xs text-text-primary px-1 py-0.5 rounded border border-accent-border"
            onFocus={(e) => e.currentTarget.select()}
            onBlur={(e) => {
              const trimmed = e.target.value.trim().slice(0, 100);
              if (trimmed && trimmed !== entry.presetName) {
                updateCardEntry(profileId, configId, entry.id, { presetName: trimmed });
              }
              setEditingName(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditingName(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setEditingName(true); }}
            title="Click to rename"
            aria-label={`Rename ${entry.presetName}`}
            className="text-ui-xs text-text-primary truncate cursor-text bg-transparent border-0 p-0 text-left w-full hover:text-accent transition-colors"
          >
            {entry.presetName}
          </button>
        )}
        {editingFont ? (
          <input
            autoFocus
            defaultValue={entry.fontName}
            className="w-full bg-bg-deep text-ui-xs text-text-muted font-mono px-1 py-0.5 rounded border border-border-subtle"
            onFocus={(e) => e.currentTarget.select()}
            onBlur={(e) => { updateCardEntry(profileId, configId, entry.id, { fontName: sanitizeFontName(e.target.value || entry.fontName) }); setEditingFont(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingFont(false); }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <button
            type="button"
            className="block w-full text-left text-ui-xs text-text-muted font-mono truncate cursor-text hover:text-accent transition-colors"
            onClick={(e) => { e.stopPropagation(); setEditingFont(true); }}
            title="The folder on the SD card with the sounds for this preset. Click to change it."
          >
            {entry.fontName}/
          </button>
        )}
      </div>

      {/* Source badge — tokenised identity colours */}
      <span
        className="text-ui-xs shrink-0 px-1 py-px rounded border"
        style={
          entry.source.type === 'builtin'
            ? {
                color: 'rgb(var(--status-info) / 0.65)',
                borderColor: 'rgb(var(--status-info) / 0.3)',
              }
            : entry.source.type === 'custom'
              ? {
                  color: 'rgb(var(--accent) / 0.65)',
                  borderColor: 'rgb(var(--accent) / 0.3)',
                }
              : {
                  color: 'rgb(var(--text-muted))',
                  borderColor: 'var(--border-subtle)',
                }
        }
      >
        {sourceBadge}
      </span>

      {/* Style */}
      <span className="text-ui-xs text-text-muted shrink-0">{styleOf(entry.config)}</span>

      {totalCount > 1 && ([-1, 1] as const).map((step) => (
        <button
          key={step}
          type="button"
          disabled={index + step < 0 || index + step >= totalCount}
          onClick={() => reorderCardEntries(profileId, configId, index, index + step)}
          aria-label={`Move ${entry.presetName} ${step < 0 ? 'up' : 'down'}`}
          title={`Move ${step < 0 ? 'up' : 'down'}. Key: Alt and an arrow`}
          className="min-w-6 min-h-6 shrink-0 text-ui-sm text-text-muted hover:text-accent disabled:opacity-30"
        >
          <span aria-hidden="true">{step < 0 ? '↑' : '↓'}</span>
        </button>
      ))}

      {/* Remove */}
      <button
        onClick={() => removeCardEntry(profileId, configId, entry.id)}
        className="min-w-6 min-h-6 text-text-muted text-ui-sm shrink-0"
        style={{ ['--hover-color' as string]: 'rgb(var(--status-error))' }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'rgb(var(--status-error))'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = ''; }}
        aria-label={`Remove ${entry.presetName}`}
        title="Take it off this list"
      >
        &times;
      </button>
    </div>
  );
}

// ─── Card Preset Composer ───

function CardPresetComposer({ profile }: { profile: SaberProfile }) {
  const addCardEntry = useSaberProfileStore((s) => s.addCardEntry);
  const config = useBladeStore((s) => s.config);
  const templateImportRef = useRef<HTMLInputElement>(null);

  const activeConfig = profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0];
  if (!activeConfig) return null;

  const handleAddCurrent = () => {
    addCardEntry(profile.id, activeConfig.id, {
      presetName: config.name ?? 'Custom Style',
      fontName: sanitizeFontName(config.name ?? 'custom'),
      source: { type: 'inline' },
      config: { ...config },
    });
  };

  const handleLoadBuiltinTemplate = (template: CardTemplate) => {
    for (const entry of template.entries) {
      addCardEntry(profile.id, activeConfig.id, {
        presetName: entry.presetName,
        fontName: entry.fontName,
        source: entry.source,
        config: entry.config,
      });
    }
  };

  const handleExportTemplate = () => {
    downloadCardTemplate(activeConfig);
  };

  const handleImportTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { entries } = await readCardTemplateFile(file);
      for (const entry of entries) {
        addCardEntry(profile.id, activeConfig.id, {
          presetName: entry.presetName,
          fontName: entry.fontName,
          source: entry.source as CardPresetEntry['source'],
          config: entry.config,
        });
      }
      toast.success(`Added ${entries.length} preset${entries.length === 1 ? '' : 's'}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'This file is not a list of presets';
      toast.error(`Nothing was added. ${msg}`);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      {/* Quick-switch */}
      {profile.cardConfigs.length > 0 && (
        <CardConfigSwitcher profile={profile} />
      )}

      {/* Add actions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          onClick={handleAddCurrent}
          className="text-ui-xs px-2 py-0.5 rounded border border-accent-border/40 text-accent bg-accent-dim/20 hover:bg-accent-dim/40 transition-colors"
        >
          + Add the open design
        </button>
        <select
          value=""
          onChange={(e) => {
            const t = CARD_TEMPLATES.find((t) => t.id === e.target.value);
            if (t) handleLoadBuiltinTemplate(t);
          }}
          aria-label="Add a ready-made set of presets"
          className="text-ui-xs px-2 py-0.5 rounded border border-border-subtle bg-bg-deep text-text-muted hover:text-text-secondary transition-colors cursor-pointer"
        >
          <option value="" disabled>Add a ready-made set…</option>
          {CARD_TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>{t.name} ({t.entries.length})</option>
          ))}
        </select>
        <span className="flex-1" />
        <button
          onClick={handleExportTemplate}
          disabled={activeConfig.entries.length === 0}
          title="Save this list as a file, to use it for another saber or share it"
          className="text-ui-xs px-2 py-0.5 rounded border border-border-subtle text-text-muted hover:text-text-secondary transition-colors disabled:opacity-40"
        >
          Save list
        </button>
        <button
          onClick={() => templateImportRef.current?.click()}
          title="Add the presets from a list you saved as a file"
          className="text-ui-xs px-2 py-0.5 rounded border border-border-subtle text-text-muted hover:text-text-secondary transition-colors"
        >
          Load list
        </button>
        <input ref={templateImportRef} type="file" accept=".json" onChange={handleImportTemplate} className="hidden" aria-label="List file" data-help="list-file" />
        <span className="text-ui-xs text-text-muted w-full">
          {activeConfig.entries.length} preset{activeConfig.entries.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Entry list */}
      {activeConfig.entries.length === 0 ? (
        <div className="text-ui-xs text-text-muted text-center py-4 border border-dashed border-border-subtle rounded">
          No presets in this list yet. Add the design you have open, or press Add to saber at the bottom at any time.
        </div>
      ) : (
        <div className="space-y-1" role="listbox" aria-label="Card preset entries" aria-roledescription="reorderable list">
          {activeConfig.entries.map((entry, i) => (
            <CardEntryRow
              key={entry.id}
              entry={entry}
              index={i}
              profileId={profile.id}
              configId={activeConfig.id}
              totalCount={activeConfig.entries.length}
            />
          ))}
        </div>
      )}

      {activeConfig.entries.length > 0 && (
        <div className="text-ui-xs text-text-muted text-center">
          The saber plays them in this order. Click a name or a folder to change it.
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───

/** @param hasList The sabers are listed next to it, so it needs no switch of its own. */
export function SaberProfileManager({ hasList = false }: { hasList?: boolean }) {
  const profiles = useSaberProfileStore((s) => s.profiles);
  const activeProfileId = useSaberProfileStore((s) => s.activeProfileId);
  const switchProfile = useSaberProfileStore((s) => s.switchProfile);
  const createProfile = useSaberProfileStore((s) => s.createProfile);
  const duplicateProfile = useSaberProfileStore((s) => s.duplicateProfile);
  const deleteProfile = useSaberProfileStore((s) => s.deleteProfile);
  const exportProfile = useSaberProfileStore((s) => s.exportProfile);
  const importProfile = useSaberProfileStore((s) => s.importProfile);
  const copyPresetsToProfile = useSaberProfileStore((s) => s.copyPresetsToProfile);
  const fallbackConfig = useBladeStore((s) => s.config);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSaber, setNewSaber] = useState<SaberId>('unsure');
  const [newBoard, setNewBoard] = useState('Proffie V3');
  const [newCard, setNewCard] = useState('16GB');
  const [showCopyModal, setShowCopyModal] = useState<string | null>(null);
  const [selectedPresets, setSelectedPresets] = useState<Set<string>>(new Set());
  const [copyTarget, setCopyTarget] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const defaultName = `My Saber ${profiles.length + 1}`;
  const handleCreate = () => {
    const { id } = createProfile(newName.trim() || defaultName, '', newBoard, newCard);
    switchProfile(id);
    setUpSaber(newSaber);
    playUISound('success');
    setNewName('');
    setNewSaber('unsure');
    setShowCreate(false);
  };

  const handleExport = (id: string) => {
    const json = exportProfile(id);
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const profile = profiles.find((p) => p.id === id);
    a.href = url;
    a.download = `${profile?.name ?? 'saber-profile'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Nothing was added: the file is larger than 5 MB');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = importProfile(reader.result as string);
      if (!result) {
        toast.error('Nothing was added: this is not a saber saved with KyberStation');
      } else {
        toast.success(`Added “${result.name}”`);
      }
    };
    reader.onerror = () => {
      toast.error('Nothing was added: the file could not be read');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDelete = (id: string) => {
    if (deleteConfirm === id) {
      deleteProfile(id);
      setDeleteConfirm(null);
    } else {
      setDeleteConfirm(id);
    }
  };

  const handleCopyPresets = () => {
    if (!showCopyModal || !copyTarget || selectedPresets.size === 0) return;
    copyPresetsToProfile(showCopyModal, copyTarget, Array.from(selectedPresets));
    setShowCopyModal(null);
    setSelectedPresets(new Set());
    setCopyTarget('');
  };

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? null;
  const representativeConfig = activeProfile
    ? getRepresentativeConfig(activeProfile, fallbackConfig)
    : null;

  return (
    <div className="space-y-4">
      <input ref={importRef} type="file" accept=".json" onChange={handleImport} className="hidden" aria-label="Saber file" data-help="saber-file" />
      {profiles.length > 0 && (
        <div className="flex justify-end gap-1.5">
          <button
            onClick={() => importRef.current?.click()}
            className="px-2 py-1 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
            title="Add a saber from a file you saved here before"
          >
            Import
          </button>
          <button
            onClick={() => setShowCreate(!showCreate)}
            aria-expanded={showCreate}
            className="px-2 py-1 rounded text-ui-xs font-medium bg-accent-dim border border-accent-border text-accent hover:bg-accent/20 transition-colors"
          >
            + New Saber
          </button>
        </div>
      )}

      {/* ── Create form ── */}
      {showCreate && (
        <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="new-saber-name" className="text-ui-xs text-text-muted block mb-1">Name</label>
              <input id="new-saber-name" type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={defaultName} className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary placeholder:text-text-muted" autoFocus />
            </div>
            <div>
              <label htmlFor="new-saber-model" className="text-ui-xs text-text-muted block mb-1">Which saber is it?</label>
              <select id="new-saber-model" value={newSaber} onChange={(e) => setNewSaber(e.target.value as SaberId)} className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary">
                {ALL_SABERS.map((s) => <option key={s.id} value={s.id}>{s.id === 'unsure' ? 'Not sure, or another one' : s.name}</option>)}
              </select>
            </div>
            {newSaber === 'unsure' && (
            <div>
              <label htmlFor="new-saber-board" className="text-ui-xs text-text-muted block mb-1">Board</label>
              <select id="new-saber-board" value={newBoard} onChange={(e) => setNewBoard(e.target.value)} className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary">
                <optgroup label="Proffie">
                  <option>Proffie V3</option>
                  <option>Proffie V2</option>
                  <option>Proffie Lite</option>
                  <option>Proffie Clone</option>
                </optgroup>
                <optgroup label="Notes only">
                  <option>CFX</option>
                  <option>GH V4</option>
                  <option>GH V3</option>
                </optgroup>
                <optgroup label="Xenopixel">
                  <option>Xenopixel V3</option>
                  <option>Xenopixel V2</option>
                </optgroup>
                <optgroup label="To design with only">
                  <option>Verso</option>
                  <option>DamienSaber</option>
                  <option>SN-Pixel V4</option>
                  <option>SN-Pixel V4 Pro</option>
                  <option>Asteria</option>
                  <option>Darkwolf</option>
                  <option>LGT Baselit</option>
                  <option>S-RGB</option>
                </optgroup>
              </select>
            </div>
            )}
            <div>
              <label htmlFor="new-saber-card" className="text-ui-xs text-text-muted block mb-1">SD Card</label>
              <select id="new-saber-card" value={newCard} onChange={(e) => setNewCard(e.target.value)} className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary">
                {Object.keys(CARD_SIZES).map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-1.5">
            <button onClick={handleCreate} className="px-3 py-1.5 rounded text-ui-xs font-medium bg-accent-dim border border-accent-border text-accent hover:bg-accent/20 transition-colors">Create</button>
            <button onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded text-ui-xs text-text-muted border border-border-subtle hover:text-text-primary transition-colors">Cancel</button>
          </div>
        </div>
      )}

      {/* ── Profile tab strip (switcher for non-active profiles) ── */}
      {!hasList && profiles.length > 1 && (
        <ProfileTabStrip
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSwitch={(id) => { playUISound('preset-loaded'); switchProfile(id); }}
        />
      )}

      {/* ── Active profile: character sheet ── */}
      {activeProfile && representativeConfig && (
        <div className="bg-bg-surface rounded-panel border border-border-subtle overflow-hidden">
          {/* Hero */}
          <div className="px-4 pt-3 pb-3">
            <ProfileHero profile={activeProfile} representativeConfig={representativeConfig} />
            <div className="mt-2">
              <ProfileStorageBar profile={activeProfile} />
            </div>
            <div className="mt-3">
              <CharacterSheetActions
                onCopyPresets={() => setShowCopyModal(activeProfile.id)}
                onDuplicate={() => duplicateProfile(activeProfile.id)}
                onExport={() => handleExport(activeProfile.id)}
                onDelete={() => handleDelete(activeProfile.id)}
              />
            </div>

            {/* Delete confirmation — tokenised, Linear-flat */}
            {deleteConfirm === activeProfile.id && (
              <div
                className="mt-2 p-2 rounded text-ui-xs flex items-center gap-2 border flex-wrap"
                style={{
                  background: 'rgb(var(--status-error) / 0.1)',
                  borderColor: 'rgb(var(--status-error) / 0.3)',
                  color: 'rgb(var(--status-error))',
                }}
              >
                <span aria-hidden="true">✕</span>
                <span>Delete &quot;{activeProfile.name}&quot;? This cannot be undone.</span>
                <button
                  onClick={() => handleDelete(activeProfile.id)}
                  className="px-2 py-0.5 rounded font-medium border"
                  style={{
                    background: 'rgb(var(--status-error) / 0.2)',
                    borderColor: 'rgb(var(--status-error) / 0.5)',
                  }}
                >
                  Confirm
                </button>
                <button onClick={() => setDeleteConfirm(null)} className="px-2 py-0.5 rounded border border-border-subtle text-text-muted">Cancel</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Card Preset Composer for active profile ── */}
      {activeProfile && (
        <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle">
          <h4 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-2 flex items-center gap-1 section-header">
            Presets
            <HelpTooltip about="Presets" text="The designs on this saber. You can keep several lists; the one shown here is the one that is exported." />
          </h4>
          <CardPresetComposer profile={activeProfile} />
        </div>
      )}

      {/* ── Its notes, and its first preset in numbers ── */}
      {activeProfile && representativeConfig && (
        <div className="bg-bg-surface rounded-panel border border-border-subtle overflow-hidden">
          <div className="px-4 pb-2 border-b border-border-subtle/60">
            {/* Workbench-private notes + description (auto-save on blur) */}
            <ProfileMetaBlock profile={activeProfile} />
          </div>

          {/* Category blocks — responsive: 1 col at narrow, 2 col at tablet+ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 px-4 py-4">
            <BladeSpecsBlock profile={activeProfile} config={representativeConfig} />
            <EquippedStyleBlock config={representativeConfig} />
            <EquippedFontBlock profile={activeProfile} />
            <SmoothSwingBlock folder={firstFontFolder(activeProfile)} />
            <div className="md:col-span-2">
              <ButtonMapBlock profile={activeProfile} />
            </div>
          </div>
        </div>
      )}

      {profiles.length === 0 && !showCreate && (
        <div className="mx-auto max-w-md space-y-3 rounded-panel border border-dashed border-border-subtle bg-bg-surface/50 p-5 text-center">
          <p className="text-ui-sm text-text-primary font-medium">You haven&rsquo;t added a saber yet.</p>
          <p className="text-ui-sm text-text-secondary leading-relaxed">
            Add yours to collect the designs you want on it and export them together, with the right settings for its
            board. Without one, you can still export the design you have open.
          </p>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => setShowCreate(true)}
              data-help="saber-add"
              className="px-3 py-1.5 rounded text-ui-sm font-medium bg-accent-dim border border-accent-border text-accent hover:bg-accent/20 transition-colors"
            >
              Add your saber
            </button>
            <button
              onClick={() => importRef.current?.click()}
              title="Add a saber from a file you saved here before"
              className="px-3 py-1.5 rounded text-ui-sm text-text-secondary border border-border-subtle hover:text-text-primary transition-colors"
            >
              Import
            </button>
          </div>
        </div>
      )}

      {/* ── Copy presets modal ── */}
      {showCopyModal && (
        <CopyPresetsModal
          sourceProfileId={showCopyModal}
          profiles={profiles}
          selectedPresets={selectedPresets}
          onTogglePreset={(id) => {
            const s = new Set(selectedPresets);
            s.has(id) ? s.delete(id) : s.add(id);
            setSelectedPresets(s);
          }}
          copyTarget={copyTarget}
          onCopyTargetChange={setCopyTarget}
          onConfirm={handleCopyPresets}
          onClose={() => setShowCopyModal(null)}
        />
      )}
    </div>
  );
}

// ─── Copy Presets Modal ───

function CopyPresetsModal({
  sourceProfileId,
  profiles,
  selectedPresets,
  onTogglePreset,
  copyTarget,
  onCopyTargetChange,
  onConfirm,
  onClose,
}: {
  sourceProfileId: string;
  profiles: SaberProfile[];
  selectedPresets: Set<string>;
  onTogglePreset: (id: string) => void;
  copyTarget: string;
  onCopyTargetChange: (v: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  // Modal a11y: ESC-to-close, Tab focus trap, initial + restore focus.
  const { dialogRef } = useModalDialog<HTMLDivElement>({
    isOpen: true,
    onClose,
  });

  const source = profiles.find((p) => p.id === sourceProfileId);
  const entries = (source && activeCard(source)?.entries) ?? [];
  const hasPresets = entries.length > 0;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="copy-presets-modal-title"
    >
      <div className="bg-bg-secondary border border-border-light rounded-lg shadow-xl w-full max-w-sm mx-4 p-4 space-y-3">
        <h4 id="copy-presets-modal-title" className="text-ui-base font-medium text-text-primary">Copy Presets</h4>
        {!hasPresets || !source ? (
          <p className="text-ui-xs text-text-muted">No presets to copy.</p>
        ) : (
          <>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {entries.map((entry) => (
                <label key={entry.id} className="flex items-center gap-2 text-ui-xs text-text-secondary cursor-pointer hover:bg-bg-surface rounded px-2 py-1">
                  <input type="checkbox" checked={selectedPresets.has(entry.id)} onChange={() => onTogglePreset(entry.id)} />
                  {entry.presetName}
                </label>
              ))}
            </div>
            <div>
              <label htmlFor="copy-target" className="text-ui-xs text-text-muted block mb-1">Copy to:</label>
              <select
                id="copy-target"
                data-autofocus
                value={copyTarget}
                onChange={(e) => onCopyTargetChange(e.target.value)}
                className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary"
              >
                <option value="">Select target saber...</option>
                {profiles.filter((p) => p.id !== sourceProfileId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="flex gap-1.5">
              <button onClick={onConfirm} disabled={!copyTarget || selectedPresets.size === 0} className="px-3 py-1.5 rounded text-ui-xs font-medium bg-accent-dim border border-accent-border text-accent hover:bg-accent/20 transition-colors disabled:opacity-40">Copy {selectedPresets.size} Preset{selectedPresets.size !== 1 ? 's' : ''}</button>
              <button onClick={onClose} className="px-3 py-1.5 rounded text-ui-xs text-text-muted border border-border-subtle">Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
