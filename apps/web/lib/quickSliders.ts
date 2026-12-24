// ─── The sliders of Fine tuning ───
//
// Read by the page, the few under the blade, and the reference on /docs. What
// each one does is in sliderHelp.ts.

import { INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import type { SliderKey } from './sliderHelp';

export interface SliderParam {
  key: SliderKey;
  label: string;
  type: 'slider';
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
}

export interface ColorParam {
  key: SliderKey;
  label: string;
  type: 'color';
}

export interface SelectParam {
  key: SliderKey;
  label: string;
  type: 'select';
  options: Array<{ value: string; label: string }>;
  default: string;
}

export type Param = SliderParam | ColorParam | SelectParam;

export interface ParamGroup {
  id: string;
  label: string;
  icon: string;
  description: string;
  params: Param[];
}

// ─── The ones people reach for most: under the blade, and in Quick on a phone ───

export const QUICK_ACCESS: SliderParam[] = [
  { key: 'shimmer', label: 'Shimmer', type: 'slider', min: 0, max: 100, step: 1, default: 10, unit: '%' },
  { key: 'noiseIntensity', label: 'Noise Intensity', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'motionSwingBrighten', label: 'Swing Brighten', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'colorHueShiftSpeed', label: 'Hue Shift Speed', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'colorBrightnessWave', label: 'Brightness Wave', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'emitterFlare', label: 'Emitter Flare', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
];

// ─── All of them, in groups ───

export const DIRECTION: SelectParam = { key: 'spatialDirection', label: 'Direction', type: 'select', default: 'hilt-to-tip', options: [
  { value: 'hilt-to-tip', label: 'Hilt to Tip' },
  { value: 'tip-to-hilt', label: 'Tip to Hilt' },
  { value: 'center-out', label: 'Center Out' },
  { value: 'edges-in', label: 'Edges In' },
] };

export const PARAM_GROUPS: ParamGroup[] = [
  {
    id: 'noise',
    label: 'Noise & Texture',
    icon: '~',
    description: 'Dark patches that drift along the blade.',
    params: [
      { key: 'noiseIntensity', label: 'Noise Intensity', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'noiseScale', label: 'Scale', type: 'slider', min: 1, max: 100, step: 1, default: 30 },
      { key: 'noiseSpeed', label: 'Speed', type: 'slider', min: 0, max: 100, step: 1, default: 20 },
      { key: 'noiseOctaves', label: 'Detail', type: 'slider', min: 1, max: 6, step: 1, default: 2 },
      { key: 'noiseTurbulence', label: 'Turbulence', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
    ],
  },
  {
    id: 'motion',
    label: 'Motion Reactivity',
    icon: '>>',
    description: 'What the blade does when you move it.',
    params: [
      { key: 'motionSwingSensitivity', label: 'Swing Sensitivity', type: 'slider', min: 0, max: 100, step: 1, default: 50 },
      { key: 'motionAngleInfluence', label: 'Angle Influence', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'motionTwistResponse', label: 'Twist Response', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'motionSmoothing', label: 'Smoothing', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'motionSwingBrighten', label: 'Swing Brighten', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'motionSwingColorShift', label: 'Swing Color', type: 'color' },
    ],
  },
  {
    id: 'color',
    label: 'Color Dynamics',
    icon: '*',
    description: 'Color and brightness that change by themselves.',
    params: [
      { key: 'colorHueShiftSpeed', label: 'Hue Shift Speed', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'colorSaturationPulse', label: 'Saturation Pulse', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'colorBrightnessWave', label: 'Brightness Wave', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'colorFlickerRate', label: 'Flicker Rate', type: 'slider', min: 0, max: 100, step: 1, default: 0 },
      { key: 'colorFlickerDepth', label: 'Flicker Depth', type: 'slider', min: 0, max: 100, step: 1, default: 30 },
    ],
  },
  {
    id: 'spatial',
    label: 'Spatial Pattern',
    icon: '|||',
    description: 'The shape of Brightness Wave, which is under Color Dynamics.',
    params: [
      { key: 'spatialWaveFrequency', label: 'Wave Frequency', type: 'slider', min: 1, max: 20, step: 1, default: 3 },
      { key: 'spatialWaveSpeed', label: 'Wave Speed', type: 'slider', min: 0, max: 100, step: 1, default: 30 },
      DIRECTION,
      { key: 'spatialSpread', label: 'Spread', type: 'slider', min: 0, max: 100, step: 1, default: 50 },
      { key: 'spatialPhase', label: 'Phase', type: 'slider', min: 0, max: 360, step: 5, default: 0, unit: '\u00B0' },
    ],
  },
  {
    id: 'blend',
    label: 'Blend & Layer',
    icon: '///',
    description: 'A second style mixed into yours.',
    params: [
      // No blend modes: only plain mixing looks the same on the saber.
      { key: 'blendSecondaryStyle', label: 'Secondary Style', type: 'select', default: '', options: [
        { value: '', label: 'None' },
        { value: 'stable', label: 'Stable' },
        { value: 'unstable', label: 'Unstable' },
        { value: 'fire', label: 'Fire' },
        { value: 'pulse', label: 'Pulse' },
        { value: 'rotoscope', label: 'Rotoscope' },
        { value: 'gradient', label: 'Gradient' },
        { value: 'photon', label: 'Photon' },
        { value: 'plasma', label: 'Plasma' },
        { value: 'crystalShatter', label: 'Crystal Shatter' },
        { value: 'aurora', label: 'Aurora' },
        { value: 'cinder', label: 'Cinder' },
        { value: 'prism', label: 'Prism' },
        { value: 'dataStream', label: 'Data Stream' },
        { value: 'gravity', label: 'Gravity' },
        { value: 'ember', label: 'Ember' },
        { value: 'automata', label: 'Automata' },
        { value: 'helix', label: 'Helix' },
        { value: 'candle', label: 'Candle' },
        { value: 'shatter', label: 'Shatter' },
        { value: 'neutron', label: 'Neutron' },
        { value: 'torrent', label: 'Torrent' },
        { value: 'moire', label: 'Moir\u00e9' },
        { value: 'cascade', label: 'Cascade' },
        { value: 'vortex', label: 'Vortex' },
        { value: 'nebula', label: 'Nebula' },
        { value: 'tidal', label: 'Tidal' },
        { value: 'mirage', label: 'Mirage' },
        ...INTERACTIVE_STYLES.map((s) => ({ value: s.id, label: s.label })),
      ]},
      { key: 'blendSecondaryAmount', label: 'Mix Amount', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
      { key: 'blendMaskType', label: 'Mask', type: 'select', default: 'none', options: [
        { value: 'none', label: 'None' },
        { value: 'gradient', label: 'Gradient' },
        { value: 'noise', label: 'Noise' },
        { value: 'wave', label: 'Wave' },
      ]},
    ],
  },
  {
    id: 'tip',
    label: 'Tip & Emitter',
    icon: '^',
    description: 'A color of its own for the tip, and a glow at the hilt.',
    params: [
      { key: 'tipColor', label: 'Tip Color', type: 'color' },
      { key: 'tipLength', label: 'Tip Length', type: 'slider', min: 0, max: 50, step: 1, default: 10, unit: '%' },
      { key: 'tipFade', label: 'Tip Fade', type: 'slider', min: 0, max: 100, step: 1, default: 50, unit: '%' },
      { key: 'emitterFlare', label: 'Emitter Flare', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
      { key: 'emitterFlareWidth', label: 'Flare Width', type: 'slider', min: 0, max: 50, step: 1, default: 5, unit: '%' },
    ],
  },
];

/** Shimmer comes first among the colors on the page. */
export const TUNING_GROUPS: readonly ParamGroup[] = PARAM_GROUPS.map((group) =>
  group.id === 'color' ? { ...group, params: [QUICK_ACCESS[0]!, ...group.params] } : group,
);

const atRest = (param: Param, value: unknown) => value === undefined || (param.type !== 'color' && value === param.default);

/** How many of these a design moved. Shimmer belongs to every design, so it doesn't count. */
export const changedParams = (params: readonly Param[], config: object): number =>
  params.filter((p) => p.key !== 'shimmer' && !atRest(p, (config as Record<string, unknown>)[p.key])).length;

/** The settings that put these back. */
export const resetParams = (params: readonly Param[]): Record<string, unknown> =>
  Object.fromEntries(params.map((p) => [p.key, p.type === 'color' ? undefined : p.key === 'shimmer' ? (p.default as number) / 100 : p.default]));
