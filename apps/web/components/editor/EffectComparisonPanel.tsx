'use client';

// Every effect of the design next to each other, drawn by the ProffieOS code
// the design exports, with the looks and reactions it has. The strips are
// stills. One plays while the pointer or the keyboard is on it, or all do.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chosenLook, LOOK_EFFECTS, type LookEffect } from '@kyberstation/codegen';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { useSeen } from '@/hooks/useSeen';
import { EffectStrip, stillOf, type StripDesign } from '@/lib/blade/effectStrip';
import { getThemeById } from '@/lib/canvasThemes';
import { colorOf } from '@/lib/effectLooks';
import { useEditedBlade } from '@/lib/blades';
import { planEngineRender } from '@/lib/engineRenderMode';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { COMBAT_EFFECTS, SWING_ROW } from './combat-effects/effectCatalog';
import { Button } from './composition/parts';
import { toCss } from '@/lib/ledColor';

const MAX_FPS = 30;
/** Wait for a dragged slider to stop before drawing new stills. */
const SETTLE_MS = 150;

const labelOf = (effect: LookEffect) =>
  effect === 'swing' ? SWING_ROW.label : (COMBAT_EFFECTS.find((e) => e.id === effect)?.label ?? effect);

function draw(canvas: HTMLCanvasElement | null, pixels: Uint8Array, background: string): void {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const { width, height } = canvas;
  const leds = pixels.length / 3;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < leds; i++) {
    const from = Math.round((i * width) / leds);
    ctx.fillStyle = toCss({ r: pixels[i * 3]!, g: pixels[i * 3 + 1]!, b: pixels[i * 3 + 2]! });
    ctx.fillRect(from, 0, Math.round(((i + 1) * width) / leds) - from, height);
  }
}

interface StripProps {
  effect: LookEffect;
  design: StripDesign;
  background: string;
  playAll: boolean;
  /** Nothing may move: the app is paused or motion is reduced. */
  frozen: boolean;
  onOpen: (effect: LookEffect) => void;
}

const Strip = memo(function Strip({ effect, design, background, playAll, frozen, onOpen }: StripProps) {
  const rowRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strip = useRef<EffectStrip | null>(null);
  const { inView } = useSeen(rowRef, '0px');
  const [active, setActive] = useState(false);
  const playing = inView && !frozen && (playAll || active);

  useEffect(() => {
    strip.current = null;
    if (playing || !inView) return;
    draw(canvasRef.current, stillOf(design, effect), background);
  }, [playing, inView, design, effect, background]);

  useAnimationFrame(
    (delta) => {
      strip.current ??= new EffectStrip(design, effect);
      strip.current.advance(Math.min(delta, 100));
      draw(canvasRef.current, strip.current.pixels, background);
    },
    { enabled: playing, maxFps: MAX_FPS },
  );

  const label = labelOf(effect);
  const look = chosenLook(design.config, effect)?.label ?? 'Plain';
  const color = colorOf(design.config, effect);
  return (
    <button
      ref={rowRef}
      type="button"
      onClick={() => onOpen(effect)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(true)}
      onPointerLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
      className="group flex w-full items-center gap-2 text-left"
    >
      <span className="w-16 shrink-0 text-ui-xs font-medium text-text-primary group-hover:text-accent">{label}</span>
      <canvas ref={canvasRef} aria-hidden width={432} height={1} className="h-6 min-w-0 flex-1 rounded-sm border border-border-subtle" />
      <span className="w-24 shrink-0 truncate text-ui-xs text-text-secondary">{look}</span>
      <span
        aria-hidden
        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-border-light"
        style={{ backgroundColor: toCss(color) }}
      />
    </button>
  );
});

export function EffectComparisonPanel() {
  const config = useEditedBlade();
  const topology = useBladeStore((s) => s.topology);
  const { boardId } = useBoardProfile();
  const { stripBg } = getThemeById(useUIStore((s) => s.canvasTheme));
  const isPaused = useUIStore((s) => s.isPaused);
  const close = useUIStore((s) => s.toggleEffectComparison);
  const setCombatEffect = useUIStore((s) => s.setCombatEffect);
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);
  const [playAll, setPlayAll] = useState(false);

  const [settled, setSettled] = useState({ config, topology });
  useEffect(() => {
    const timer = setTimeout(() => setSettled({ config, topology }), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [config, topology]);
  const design = useMemo<StripDesign>(
    () => ({ ...settled, plan: planEngineRender(settled.config, { boardId, hardwarePreview: true, topology: settled.topology }) }),
    [settled, boardId],
  );

  const open = useCallback((effect: LookEffect) => {
    setCombatEffect(effect);
    setActiveSection('combat-effects');
  }, [setCombatEffect, setActiveSection]);

  const frozen = isPaused || reducedMotion;
  return (
    <div className="bg-bg-secondary/30 px-3 pb-2 pt-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1.5">
        <h2 className="text-ui-sm font-semibold text-text-primary">Effects side by side</h2>
        <p className="min-w-0 flex-1 text-ui-xs text-text-secondary">
          {isPaused ? 'The app is paused, so the strips stand still.'
            : reducedMotion ? 'Reduced motion is on, so the strips stand still.'
            : 'Drawn by your saber’s own code. Point at a strip to play it, click it to change the effect.'}
        </p>
        {!frozen && <Button pressed={playAll} onClick={() => setPlayAll(!playAll)}>Play all</Button>}
        <Button onClick={close}>Close<span className="sr-only"> the effect comparison</span></Button>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 xl:grid-cols-3">
        {LOOK_EFFECTS.map((effect) => (
          <Strip key={effect} effect={effect} design={design} background={stripBg} playAll={playAll} frozen={frozen} onOpen={open} />
        ))}
      </div>
    </div>
  );
}
