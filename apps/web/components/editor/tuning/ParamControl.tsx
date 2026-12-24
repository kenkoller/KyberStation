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
import { ExpressionEditor } from '../routing/ExpressionEditor';
import { toast } from '@/lib/toastManager';
import { sourceName, whyNoRoute } from '@/lib/routing';
import type { ColorParam, Param, SelectParam, SliderParam } from '@/lib/quickSliders';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { SLIDER_HELP, whatItNeeds } from '@/lib/sliderHelp';
import type { BladeConfig as ExportConfig } from '@kyberstation/codegen';

// Stable empty-array reference for the modulation bindings selector.
// Without this, `?? []` returns a new reference every render and
// triggers Zustand's "store rerender detected" loop. See dcd4dd4 note.
const EMPTY_BINDINGS: readonly SerializedBinding[] = [];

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
export function GrayNote({ params }: { params: readonly Param[] }) {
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
  // Some sliders are on the screen twice, so the id can't come from the key.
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
                  borderColor: 'var(--border-subtle)',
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

/** One setting: a slider, a color or a list, as its entry in quickSliders.ts says. */
export function ParamControl({ param }: { param: Param }) {
  const value = useBladeStore((s) => (s.config as Record<string, unknown>)[param.key]);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const onChange = (next: unknown) => updateConfig({ [param.key]: next });
  if (param.type === 'slider') return <SliderControl param={param} value={(value as number) ?? param.default} onChange={onChange} />;
  if (param.type === 'color') return <ColorControl param={param} value={value as { r: number; g: number; b: number } | undefined} onChange={onChange} />;
  return <SelectControl param={param} value={(value as string) ?? param.default} onChange={onChange} />;
}
