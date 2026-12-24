// What the sound page lists: the sounds of a font by what plays them, and the
// sliders for listening here.

import type { SoundPart } from '@kyberstation/sound';
import type { HelpTopicId } from '@/lib/help/topics';
import type { MixerValues } from '@/stores/audioMixerStore';

// ─── Sounds ────────────────────────────────────────────────────────────

export interface SoundEvent {
  id: string;
  label: string;
  /** When the saber plays it. */
  when: string;
  /** The files that belong here, by the name ProffieOS reads them under. */
  names: readonly string[];
  /** The one that decides whether you hear anything. */
  main: SoundPart;
  /** Every part, when there is more than `main`. */
  parts?: readonly SoundPart[];
  /** What it means when the font has none and nothing else plays. */
  without: string;
  /** The effect it goes with: it can be played as the saber does. */
  effect?: string;
  /** It goes on until the effect ends. */
  lasts?: true;
}

export const SOUND_EVENTS: readonly SoundEvent[] = [
  {
    id: 'preon', label: 'Before turning on', names: ['preon'], main: 'preon',
    when: 'The saber plays this first and lights the blade when it ends. The blade on this page lights at once, so listen to it here.',
    without: 'This font has none, so the blade lights at once.',
  },
  {
    id: 'out', label: 'Turning on', names: ['out', 'poweron'], main: 'out',
    when: 'While the blade lights up.',
    without: 'This font has none, so the blade lights without a sound.',
  },
  {
    id: 'hum', label: 'Hum', names: ['hum', 'humm'], main: 'hum',
    when: 'All the time while the blade is on.',
    without: 'This font has none, so the blade is silent until something happens.',
  },
  {
    id: 'in', label: 'Turning off', names: ['in', 'poweroff', 'pwroff'], main: 'in',
    when: 'While the blade goes out.',
    without: 'This font has none, so the hum fades out.',
  },
  {
    id: 'pstoff', label: 'After turning off', names: ['pstoff'], main: 'pstoff',
    when: 'Right after the sound for turning off.',
    without: 'This font has none.',
  },
  {
    id: 'smooth', label: 'Smooth swings', names: ['swingl', 'swingh', 'lswing', 'hswing'], main: 'swingl', parts: ['swingl', 'swingh'],
    when: 'A low and a high sound that the saber blends as the blade turns. Faster swings are louder.',
    without: 'This font has none, so only the single swing sounds play.',
  },
  {
    id: 'swing', label: 'Single swings', names: ['swng', 'swing'], main: 'swing',
    when: 'Once in a fast swing. In a font with smooth swings, only from the speed you set under Swing and hum.',
    without: 'This font has none.',
  },
  {
    id: 'slsh', label: 'Slashes', names: ['slsh'], main: 'slsh',
    when: 'In place of a single swing sound when a swing starts very suddenly.',
    without: 'This font has none.',
  },
  {
    id: 'clash', label: 'Clash', names: ['clsh', 'clash'], main: 'clash',
    when: 'When the blade hits something.',
    without: 'This font has none, so a clash is silent.',
    effect: 'clash',
  },
  {
    id: 'blast', label: 'Blast', names: ['blst', 'blaster'], main: 'blast',
    when: 'When you block a shot.',
    without: 'This font has none, so a blast is silent.',
    effect: 'blast',
  },
  {
    id: 'stab', label: 'Stab', names: ['stab'], main: 'stab',
    when: 'When you thrust the blade forward.',
    without: 'This font has none, so a stab is silent.',
    effect: 'stab',
  },
  {
    id: 'force', label: 'Force', names: ['force'], main: 'force',
    when: 'When you use the Force effect.',
    without: 'This font has none, so Force is silent.',
    effect: 'force',
  },
  {
    id: 'lockup', label: 'Lockup', names: ['bgnlock', 'lockup', 'lock', 'endlock'], main: 'lockup', parts: ['bgnlock', 'lockup', 'endlock'],
    when: 'As long as two blades are locked. It can begin and end with a sound of its own.',
    without: 'This font has none, so a lockup is silent.',
    effect: 'lockup', lasts: true,
  },
  {
    id: 'drag', label: 'Drag', names: ['bgndrag', 'drag', 'enddrag'], main: 'drag', parts: ['bgndrag', 'drag', 'enddrag'],
    when: 'As long as the tip drags over the floor.',
    without: 'This font has none, so a drag is silent.',
    effect: 'drag', lasts: true,
  },
  {
    id: 'melt', label: 'Melt', names: ['bgnmelt', 'melt', 'endmelt'], main: 'melt', parts: ['bgnmelt', 'melt', 'endmelt'],
    when: 'As long as the tip melts through something.',
    without: 'This font has none, so a melt is silent.',
    effect: 'melt', lasts: true,
  },
  {
    id: 'lightning', label: 'Lightning', names: ['bgnlb', 'lb', 'endlb'], main: 'lb', parts: ['bgnlb', 'lb', 'endlb'],
    when: 'As long as you hold off lightning.',
    without: 'This font has none, so lightning is silent.',
    effect: 'lightning', lasts: true,
  },
];

/** Sounds that belong to the saber, not to the blade. */
export const SABER_SOUNDS: ReadonlyArray<{ label: string; names: readonly string[] }> = [
  { label: 'Switching the saber on', names: ['boot'] },
  { label: 'Changing to this preset', names: ['font'] },
  { label: 'Changing the color', names: ['color', 'ccbegin', 'ccchange', 'ccend'] },
  { label: 'Low battery', names: ['lowbatt'] },
  { label: 'Quotes', names: ['quote'] },
  { label: 'Music', names: ['track'] },
];

// ─── Mixer controls ────────────────────────────────────────────────────

export interface AudioMixerControl {
  id: keyof MixerValues;
  label: string;
  category: 'eq' | 'effects' | 'master';
  min: number;
  max: number;
  step: number;
  default: number;
  unit: string;
}

export const MIXER_CONTROLS: ReadonlyArray<AudioMixerControl> = [
  // EQ
  { id: 'bass',       label: 'Bass',       category: 'eq',      min: -12, max: 12,  step: 0.5, default: 0,  unit: 'dB' },
  { id: 'mid',        label: 'Mid',        category: 'eq',      min: -12, max: 12,  step: 0.5, default: 0,  unit: 'dB' },
  { id: 'treble',     label: 'Treble',     category: 'eq',      min: -12, max: 12,  step: 0.5, default: 0,  unit: 'dB' },
  // Effects
  { id: 'distortion', label: 'Distortion', category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  { id: 'reverb',     label: 'Reverb',     category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  { id: 'delay',      label: 'Echo/Delay', category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  { id: 'chorus',     label: 'Chorus',     category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  { id: 'phaser',     label: 'Phaser',     category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  { id: 'bitcrusher', label: 'Bitcrusher', category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  { id: 'pitchShift', label: 'Pitch Shift', category: 'effects', min: -12, max: 12, step: 0.5, default: 0,  unit: 'st' },
  { id: 'compressor', label: 'Compressor', category: 'effects', min: 0,   max: 100, step: 1,   default: 0,  unit: '%'  },
  // Master
  { id: 'volume',     label: 'Volume',     category: 'master',  min: 0,   max: 100, step: 1,   default: 80, unit: '%'  },
];

// ─── Effect chain presets ──────────────────────────────────────────────

export interface AudioEffectPreset {
  id: string;
  label: string;
  description: string;
}

/**
 * Six one-click effect chains. The actual mixer-state mapping lives in
 * `audioMixerStore.applyPreset`; this catalog is just the picker copy.
 */
export const EFFECT_PRESETS: ReadonlyArray<AudioEffectPreset> = [
  { id: 'clean',         label: 'Clean',         description: 'No effects, pure sound' },
  { id: 'kylo-unstable', label: 'Kylo Unstable', description: 'Distortion + high-pass crackle' },
  { id: 'cave-echo',     label: 'Cave Echo',     description: 'Deep reverb + echo' },
  { id: 'lo-fi-retro',   label: 'Lo-Fi Retro',   description: 'Bitcrusher + low-pass warmth' },
  { id: 'underwater',    label: 'Underwater',    description: 'Heavy low-pass + chorus' },
  { id: 'force-tunnel',  label: 'Force Tunnel',  description: 'Phaser + reverb + pitch shift' },
];

// ─── Display helpers ───────────────────────────────────────────────────

/** Compact 3-letter format codes for the row badge. */
export const FORMAT_LABELS: Record<string, string> = {
  proffie: 'PRF',
  cfx:     'CFX',
  generic: 'GEN',
};

/**
 * Status-token backed completeness colors for the library row dot.
 * Tracks `--status-ok/warn/error` so theme + colorblind overrides flow
 * through automatically.
 */
export const COMPLETENESS_COLORS: Record<
  string,
  { color: string; label: string }
> = {
  complete: { color: 'rgb(var(--status-ok))',    label: 'Complete' },
  partial:  { color: 'rgb(var(--status-warn))',  label: 'Partial'  },
  minimal:  { color: 'rgb(var(--status-error))', label: 'Minimal'  },
};

// ─── Column B sub-tabs ─────────────────────────────────────────────────

export type AudioSubTab = 'events' | 'swing' | 'mixer' | 'presets' | 'sequencer';

export interface AudioSubTabDef {
  id: AudioSubTab;
  label: string;
  help: HelpTopicId;
}

/**
 * "Swing and hum" is the one that reaches the saber; the effects and the
 * sequencer only change what plays here.
 */
export const AUDIO_SUBTABS: ReadonlyArray<AudioSubTabDef> = [
  { id: 'events',    label: 'Sounds',                help: 'audio-sounds' },
  { id: 'swing',     label: 'Swing and hum',         help: 'audio-swing' },
  { id: 'mixer',     label: 'Effects (preview)',     help: 'audio-effects' },
  { id: 'presets',   label: 'Effect sets (preview)', help: 'audio-sets' },
  { id: 'sequencer', label: 'Sequencer (preview)',   help: 'audio-sequencer' },
];

export const DEFAULT_AUDIO_SUBTAB: AudioSubTab = 'events';

// ─── Format helpers ────────────────────────────────────────────────────

/** Human-readable byte sizes (1024-base, mirrors the legacy helper). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Shown above the equalizer and effects, which ProffieOS has nothing like. */
export const PREVIEW_ONLY_EFFECTS =
  'Only for listening here. ProffieOS plays sound files as they are and has no equalizer or effects. To have them on the saber, change the files in an audio program. For swing, hum and effect loudness on the saber, use Swing and hum.';
