'use client';
import { useState, useCallback, useId, useMemo, useRef, type CSSProperties, type DragEvent } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import {
  useClickToRoute,
  MODULATOR_DRAG_MIME_TYPE,
} from '@/hooks/useClickToRoute';
import { useUIStore } from '@/stores/uiStore';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { canBoardModulate } from '@/lib/boardProfiles';
import { BUILT_IN_MODULATORS, type SerializedBinding } from '@kyberstation/engine';
import { ExpressionEditor } from './routing/ExpressionEditor';
import { toast } from '@/lib/toastManager';
import { sourceName, whyNoRoute } from '@/lib/routing';
import { INTERACTIVE_STYLES } from './blade-style/styleCatalog';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { SLIDER_HELP, whatItNeeds, type SliderKey } from '@/lib/sliderHelp';
import type { BladeConfig as ExportConfig } from '@kyberstation/codegen';

// Stable empty-array reference for the modulation bindings selector.
// Without this, `?? []` returns a new reference every render and
// triggers Zustand's "store rerender detected" loop. See dcd4dd4 note.
const EMPTY_BINDINGS: readonly SerializedBinding[] = [];

// ─── Parameter Definition Types ───

interface SliderParam {
  key: SliderKey;
  label: string;
  type: 'slider';
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
}

interface ColorParam {
  key: SliderKey;
  label: string;
  type: 'color';
}

interface SelectParam {
  key: SliderKey;
  label: string;
  type: 'select';
  options: Array<{ value: string; label: string }>;
  default: string;
}

type Param = SliderParam | ColorParam | SelectParam;

interface ParamGroup {
  id: string;
  label: string;
  icon: string;
  description: string;
  quickAccess?: string[]; // keys of params to show in quick-access bank
  params: Param[];
}

// ─── Quick-Access Parameters (always visible at top) ───

const QUICK_ACCESS: SliderParam[] = [
  { key: 'shimmer', label: 'Shimmer', type: 'slider', min: 0, max: 100, step: 1, default: 10, unit: '%' },
  { key: 'noiseIntensity', label: 'Noise Intensity', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'motionSwingBrighten', label: 'Swing Brighten', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'colorHueShiftSpeed', label: 'Hue Shift Speed', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'colorBrightnessWave', label: 'Brightness Wave', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
  { key: 'emitterFlare', label: 'Emitter Flare', type: 'slider', min: 0, max: 100, step: 1, default: 0, unit: '%' },
];

// ─── Parameter Groups (accordion sections) ───

const DIRECTION: SelectParam = { key: 'spatialDirection', label: 'Direction', type: 'select', default: 'hilt-to-tip', options: [
  { value: 'hilt-to-tip', label: 'Hilt to Tip' },
  { value: 'tip-to-hilt', label: 'Tip to Hilt' },
  { value: 'center-out', label: 'Center Out' },
  { value: 'edges-in', label: 'Edges In' },
] };

const PARAM_GROUPS: ParamGroup[] = [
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
      // 2026-04-29 (Hardware Fidelity tighten): the blendMode select
      // previously offered 'normal' / 'add' / 'multiply' / 'screen' /
      // 'overlay'. Only 'normal' round-trips to a ProffieOS template
      // (Mix<> / AlphaL<>); the other 4 looked different in the
      // visualizer than on real hardware. Surface dropped; the
      // remaining 'normal' is the only valid value, so the explicit
      // control is redundant and removed. See
      // docs/HARDWARE_FIDELITY_PRINCIPLE.md.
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

// ─── Helpers ───

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : { r: 0, g: 0, b: 0 };
}

// ─── Param Controls ───

/**
 * Name and "?" of a slider. The name turns gray while the slider changes
 * nothing, and the help then says what it needs.
 */
function ParamLabel({ param, htmlFor, title, onClick, tint }: {
  param: Pick<Param, 'key' | 'label'>;
  htmlFor: string;
  title?: string;
  onClick?: () => void;
  tint?: string | null;
}) {
  const config = useBladeStore((s) => s.config);
  const needs = useMemo(() => whatItNeeds(config as unknown as ExportConfig, param.key), [config, param.key]);
  const help = SLIDER_HELP[param.key];
  return (
    <span className="flex w-36 shrink-0 items-center gap-1.5">
      <label
        htmlFor={htmlFor}
        className={`min-w-0 cursor-pointer truncate text-ui-base transition-colors ${needs ? 'text-text-muted' : 'text-text-secondary'}`}
        title={title}
        onClick={onClick}
        style={tint ? { color: tint, textShadow: `0 0 4px ${tint}` } : undefined}
      >
        {param.label}
      </label>
      <HelpTooltip about={param.label} text={needs ? `${help} ${needs}` : help} />
    </span>
  );
}

/** Under a list of sliders: what a gray name means, while there is one. */
function GrayNote({ params }: { params: readonly Param[] }) {
  const config = useBladeStore((s) => s.config);
  const gray = params.filter((p) => whatItNeeds(config as unknown as ExportConfig, p.key) !== null);
  if (gray.length === 0) return null;
  return (
    <p className="text-ui-xs text-text-muted">
      {gray.length === 1 ? `${gray[0]!.label} is gray: it` : 'Sliders with a gray name'} {gray.length === 1 ? 'changes' : 'change'} nothing right now. The ? says why.
    </p>
  );
}

function SliderControl({ param, value, onChange }: { param: SliderParam; value: number; onChange: (v: number) => void }) {
  // Some sliders are in Quick Controls and in a group, so the id can't come from the key.
  const inputId = useId();
  // Scale: shimmer is 0-1 in config but 0-100 in UI
  const isShimmer = param.key === 'shimmer';
  const displayValue = isShimmer ? Math.round(value * 100) : value;
  const boardId = useBoardProfile().boardId;
  const [showFx, setShowFx] = useState(false);

  // ── Drag-to-route drop-target state (Wave 5) ──
  // While a modulator plate is being dragged over this row, we paint a
  // distinct dashed cue (visually separate from ARMED / HOVERED /
  // BOUND so users can distinguish "I'm dragging onto this" from the
  // other three states). `dragModulatorId` is non-null only between
  // dragenter and (drop|dragleave). `dragDepthRef` tracks dragenter
  // vs. dragleave events: child elements inside the row each fire a
  // pair of dragenter/dragleave bubble events as the cursor crosses
  // their boundaries, and we only want to clear the cue when the
  // *outer* boundary is crossed. The depth counter is the standard
  // HTML5 DnD workaround. We use a ref (not state) because the count
  // never needs to trigger a re-render — only the cleared/non-cleared
  // transition into setDragModulatorId(null) does.
  const [dragModulatorId, setDragModulatorId] = useState<string | null>(null);
  const dragDepthRef = useRef(0);

  // ── Click-to-route + hover-wire integration (v1.0 Modulation Preview) ──
  // Three overlapping visual states for the slider label:
  //   1. ARMED — a plate is armed; ALL labels tint in its identity color
  //      with "Click to wire" hover hint.
  //   2. HOVERED — a plate is hovered; labels whose param is already a
  //      binding target of THAT modulator tint in its color (the
  //      "show me what this modulator drives" affordance).
  //   3. BOUND — at least one binding targets this param; left-edge
  //      accent stripe in the binding's source color so users see at
  //      a glance which sliders are wired.
  // Priority: ARMED > HOVERED > BOUND. Drop-target cue (Wave 5) is a
  // FOURTH, separate visual layer — dashed border around the row +
  // identity-color glow — so it's distinct from the other three.
  const armedModulatorId = useUIStore((s) => s.armedModulatorId);
  const hoveredModulatorId = useUIStore((s) => s.hoveredModulatorId);
  const setHoveredParameterPath = useUIStore((s) => s.setHoveredParameterPath);
  const bindings = useBladeStore((s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS);
  const { onParameterClick, dragBind } = useClickToRoute();

  /** Why the saber can't move this slider while it runs, or null. */
  const noRoute = whyNoRoute(param.key);

  const armedColor = useMemo(() => {
    if (!armedModulatorId || noRoute) return null;
    const desc = BUILT_IN_MODULATORS.find((m) => (m.id as string) === armedModulatorId);
    return desc?.colorVar ?? null;
  }, [armedModulatorId, noRoute]);

  const hoverDrivenColor = useMemo(() => {
    if (armedModulatorId) return null;
    if (!hoveredModulatorId) return null;
    const drives = bindings.some(
      (b) => b.source === hoveredModulatorId && b.target === param.key && !b.bypassed,
    );
    if (!drives) return null;
    const desc = BUILT_IN_MODULATORS.find((m) => (m.id as string) === hoveredModulatorId);
    return desc?.colorVar ?? null;
  }, [armedModulatorId, hoveredModulatorId, bindings, param.key]);

  const boundColor = useMemo(() => {
    if (armedColor || hoverDrivenColor) return null;
    const first = bindings.find((b) => b.target === param.key && !b.bypassed);
    if (!first || !first.source) return null;
    const desc = BUILT_IN_MODULATORS.find((m) => (m.id as string) === first.source);
    return desc?.colorVar ?? null;
  }, [armedColor, hoverDrivenColor, bindings, param.key]);

  const handleLabelClick = useCallback(() => {
    if (!armedModulatorId) return;
    if (noRoute) toast.error(`${param.label} can’t take a route. ${noRoute}`);
    else onParameterClick(param.key);
  }, [armedModulatorId, noRoute, onParameterClick, param.key, param.label]);

  const effectiveLabelColor = armedColor ?? hoverDrivenColor;

  // ── Drag-to-route handlers (Wave 5) ──
  // The four standard HTML5 drag-and-drop seams. We only react when
  // the dataTransfer carries our specific MIME type; that filter
  // prevents random external drags (text selections, files, images
  // from other apps) from being interpreted as modulator drops.
  //
  // Note on drag identity: HTML5 dataTransfer.getData() returns ''
  // during dragenter/dragover in every modern browser — security
  // protection so cross-origin drags can't peek at payloads pre-drop.
  // That means we can't show the *exact* dragged modulator's identity
  // color while the drag is in flight; only on drop. Until then, the
  // drop cue uses --status-magenta (the modulation accent token), so
  // it reads as "modulation incoming" without faking an identity. The
  // moment the drop completes, the binding's BOUND-color stripe takes
  // over for ongoing identification.
  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragModulatorId('__drag__');
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'link';
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDragModulatorId(null);
    }
  }, []);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(MODULATOR_DRAG_MIME_TYPE)) return;
    e.preventDefault();
    const modulatorId = e.dataTransfer.getData(MODULATOR_DRAG_MIME_TYPE);
    dragDepthRef.current = 0;
    setDragModulatorId(null);
    if (!modulatorId) return;
    if (noRoute) toast.error(`${param.label} can’t take a route. ${noRoute}`);
    else dragBind(modulatorId, param.key);
  }, [dragBind, noRoute, param.key, param.label]);

  const isDropTarget = dragModulatorId !== null;

  // Compose the drop-target visual on top of the existing bound stripe.
  // We use a 2 px solid magenta outer ring (`outline`) so it overlays
  // outside the row geometry without disturbing the inset bound stripe
  // and without re-flowing layout. A subtle magenta wash inside makes
  // the drop zone unmistakable. This treatment is intentionally
  // distinct from ARMED (label tinting), HOVERED (label tinting), and
  // BOUND (left-edge stripe) — all four states can co-exist visually
  // without conflict.
  const composedStyle: CSSProperties = {};
  if (boundColor) {
    composedStyle.boxShadow = `inset 2px 0 0 ${boundColor}`;
    composedStyle.paddingLeft = 4;
  }
  if (isDropTarget) {
    composedStyle.outline = '2px dashed rgb(var(--status-magenta))';
    composedStyle.outlineOffset = 2;
    composedStyle.background = 'rgb(var(--status-magenta) / 0.08)';
    composedStyle.borderRadius = 4;
  }

  return (
    <div
      className="relative flex items-center gap-2"
      onPointerEnter={() => setHoveredParameterPath(param.key)}
      onPointerLeave={() => setHoveredParameterPath(null)}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-dropeffect={isDropTarget ? 'link' : undefined}
      style={composedStyle}
    >
      <ParamLabel
        param={param}
        htmlFor={inputId}
        title={
          armedModulatorId
            ? (noRoute ?? `Click to let ${sourceName(armedModulatorId)} drive ${param.label}`)
            : hoverDrivenColor && hoveredModulatorId
              ? `${sourceName(hoveredModulatorId)} drives ${param.label}`
              : undefined
        }
        onClick={armedModulatorId ? handleLabelClick : undefined}
        tint={effectiveLabelColor}
      />
      <input
        id={inputId}
        type="range"
        min={param.min}
        max={param.max}
        step={param.step}
        value={displayValue}
        onChange={(e) => {
          const v = Number(e.target.value);
          onChange(isShimmer ? v / 100 : v);
        }}
        className="flex-1 min-w-0"
        aria-valuemin={param.min}
        aria-valuemax={param.max}
        aria-valuenow={displayValue}
      />
      <span className="text-ui-sm text-text-muted font-mono w-10 text-right shrink-0">
        {displayValue}{param.unit || ''}
      </span>

      {/* fx button — opens the expression editor for this param. Hidden
          when the board doesn't support modulation (the label tint +
          stripe feedback covers "you can't modulate here" already). */}
      {canBoardModulate(boardId) && (
        <button
          type="button"
          onClick={() => setShowFx((v) => !v)}
          disabled={noRoute !== null}
          className="shrink-0 h-6 px-1.5 rounded text-ui-xs font-mono border transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          style={
            showFx
              ? {
                  color: 'rgb(var(--status-magenta))',
                  background: 'rgb(var(--status-magenta) / 0.15)',
                  borderColor: 'rgb(var(--status-magenta))',
                }
              : {
                  color: 'rgb(var(--text-muted))',
                  borderColor: 'rgb(var(--border-subtle))',
                }
          }
          title={noRoute ?? 'Let a formula move this slider while the blade is on'}
          aria-pressed={showFx}
          aria-label={`Formula for ${param.label}`}
        >
          fx
        </button>
      )}

      {showFx && (
        <ExpressionEditor
          targetPath={param.key}
          targetLabel={param.label}
          onClose={() => setShowFx(false)}
        />
      )}
    </div>
  );
}

function ColorControl({ param, value, onChange }: { param: ColorParam; value?: { r: number; g: number; b: number }; onChange: (v: { r: number; g: number; b: number }) => void }) {
  const color = value ?? { r: 255, g: 255, b: 255 };
  const inputId = useId();
  return (
    <div className="flex items-center gap-2">
      <ParamLabel param={param} htmlFor={inputId} />
      <input
        id={inputId}
        type="color"
        value={rgbToHex(color.r, color.g, color.b)}
        onChange={(e) => onChange(hexToRgb(e.target.value))}
        className="w-8 h-6 rounded cursor-pointer border border-border-subtle bg-transparent touch-target"
      />
      <span className="text-ui-sm text-text-muted font-mono">
        {color.r},{color.g},{color.b}
      </span>
    </div>
  );
}

function SelectControl({ param, value, onChange }: { param: SelectParam; value: string; onChange: (v: string) => void }) {
  const inputId = useId();
  return (
    <div className="flex items-center gap-2">
      <ParamLabel param={param} htmlFor={inputId} />
      <select
        id={inputId}
        value={value ?? param.default}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-base text-text-primary touch-target"
      >
        {param.options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

// ─── Accordion Group ───

function ParamGroupAccordion({ group, isOpen, onToggle }: { group: ParamGroup; isOpen: boolean; onToggle: () => void }) {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  // Count how many params in this group are non-default
  const activeCount = useMemo(() => {
    let count = 0;
    for (const p of group.params) {
      const val = config[p.key as keyof typeof config];
      if (p.type === 'slider' && val !== undefined && val !== (p as SliderParam).default) count++;
      if (p.type === 'select' && val !== undefined && val !== (p as SelectParam).default) count++;
      if (p.type === 'color' && val !== undefined) count++;
    }
    return count;
  }, [config, group.params]);

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-3 py-2.5 bg-bg-surface hover:bg-bg-card transition-colors text-left"
        aria-expanded={isOpen}
        aria-controls={`param-group-${group.id}`}
      >
        <span className="text-ui-sm text-text-muted font-mono w-6" aria-hidden="true">{group.icon}</span>
        <span className="text-ui-xs font-medium text-text-primary flex-1">{group.label}</span>
        {activeCount > 0 && (
          <span className="text-ui-xs bg-accent-dim text-accent px-1.5 py-0.5 rounded-full border border-accent-border" aria-label={`${activeCount} active parameter${activeCount !== 1 ? 's' : ''}`}>
            {activeCount}
          </span>
        )}
        <span className={`text-text-muted text-ui-xs transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true">
          ▾
        </span>
      </button>

      {isOpen && (
        <div id={`param-group-${group.id}`} className="px-3 py-3 space-y-2.5 bg-bg-deep/50 border-t border-border-subtle">
          <p className="text-ui-xs text-text-muted mb-2">{group.description}</p>
          <GrayNote params={group.params} />
          {group.params.map((param) => {
            const val = config[param.key as keyof typeof config];
            if (param.type === 'slider') {
              return (
                <SliderControl
                  key={param.key}
                  param={param}
                  value={(val as number) ?? param.default}
                  onChange={(v) => updateConfig({ [param.key]: v })}
                />
              );
            }
            if (param.type === 'color') {
              return (
                <ColorControl
                  key={param.key}
                  param={param}
                  value={val as { r: number; g: number; b: number } | undefined}
                  onChange={(v) => updateConfig({ [param.key]: v })}
                />
              );
            }
            if (param.type === 'select') {
              return (
                <SelectControl
                  key={param.key}
                  param={param}
                  value={(val as string) ?? param.default}
                  onChange={(v) => updateConfig({ [param.key]: v })}
                />
              );
            }
            return null;
          })}

          {/* Reset group button */}
          <button
            onClick={() => {
              const reset: Record<string, unknown> = {};
              for (const p of group.params) {
                if (p.type === 'slider') reset[p.key] = (p as SliderParam).default;
                else if (p.type === 'select') reset[p.key] = (p as SelectParam).default;
                else if (p.type === 'color') reset[p.key] = undefined;
              }
              updateConfig(reset);
            }}
            className="text-ui-sm text-text-muted hover:text-red-400 transition-colors mt-1 touch-target"
          >
            Reset group
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───

export function ParameterBank() {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [showAdvanced, setShowAdvanced] = useState(false);

  const toggleGroup = useCallback((id: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Expand all / collapse all
  const expandAll = useCallback(() => {
    setOpenGroups(new Set(PARAM_GROUPS.map((g) => g.id)));
  }, []);

  const collapseAll = useCallback(() => {
    setOpenGroups(new Set());
  }, []);

  return (
    <div className="space-y-3">
      {/* Quick-Access Slider Bank — density refactor (2026-04-29):
          dropped the framing card border + "QUICK PARAMETERS" heading
          so the rows flow inline with the COLOR · BASE / IGNITION /
          RETRACTION sections above. The "Show/Hide Advanced" toggle
          stays as the one piece of chrome the section needs.

          Sliders + Direction select still own their own gap-via-space-y
          rhythm so they read as a coherent group. */}
      <div className="space-y-2">
        {QUICK_ACCESS.map((param) => {
          const val = config[param.key as keyof typeof config];
          return (
            <SliderControl
              key={param.key}
              param={param}
              value={(val as number) ?? param.default}
              onChange={(v) => updateConfig({ [param.key]: v })}
            />
          );
        })}
        {/* Only shapes Brightness Wave, so it comes with it. */}
        {whatItNeeds(config as unknown as ExportConfig, DIRECTION.key) === null && (
          <SelectControl
            param={DIRECTION}
            value={(config.spatialDirection as string) ?? DIRECTION.default}
            onChange={(v) => updateConfig({ spatialDirection: v as typeof config.spatialDirection })}
          />
        )}
        <GrayNote params={QUICK_ACCESS} />
      </div>

      {/* Show/Hide Advanced toggle — kept on its own line, no heading. */}
      <div className="flex items-center justify-end">
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`text-ui-sm font-medium transition-colors touch-target ${
            showAdvanced ? 'text-accent' : 'text-text-muted hover:text-text-secondary'
          }`}
          aria-expanded={showAdvanced}
          aria-controls="advanced-params-section"
        >
          {showAdvanced ? 'Fewer sliders' : 'More sliders'}
        </button>
      </div>

      {/* Advanced Parameter Groups (accordion) */}
      {showAdvanced && (
        <div id="advanced-params-section">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold">
              More sliders
            </h3>
            <div className="flex gap-2">
              <button
                onClick={expandAll}
                className="text-ui-xs text-text-muted hover:text-text-secondary transition-colors touch-target"
              >
                Expand all
              </button>
              <button
                onClick={collapseAll}
                className="text-ui-xs text-text-muted hover:text-text-secondary transition-colors touch-target"
              >
                Collapse all
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {PARAM_GROUPS.map((group) => (
              <ParamGroupAccordion
                key={group.id}
                group={group}
                isOpen={openGroups.has(group.id)}
                onToggle={() => toggleGroup(group.id)}
              />
            ))}
          </div>

          {/* Reset ALL advanced params */}
          <button
            onClick={() => {
              const reset: Record<string, unknown> = {};
              for (const group of PARAM_GROUPS) {
                for (const p of group.params) {
                  if (p.type === 'slider') reset[p.key] = (p as SliderParam).default;
                  else if (p.type === 'select') reset[p.key] = (p as SelectParam).default;
                  else if (p.type === 'color') reset[p.key] = undefined;
                }
              }
              updateConfig(reset);
            }}
            className="mt-3 text-ui-sm text-text-muted hover:text-red-400 transition-colors touch-target"
          >
            Reset all of these
          </button>
        </div>
      )}
    </div>
  );
}
