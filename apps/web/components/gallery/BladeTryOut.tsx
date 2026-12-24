'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BladeEngine, BladeState, type BladeConfig } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { BladeLight } from '@/lib/blade/light';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { BladeDemo, demoActions, type DemoAction } from './bladeDemo';

const FRAME_MS = 1000 / 30;
/** How long the blade keeps moving after a press when things should stay still. */
const AFTER_PRESS_MS = 1500;
const THICKNESS = 6;
/** Room around the blade for its glow. */
const MARGIN = 30;

/** Everything the blade and its buttons share. Give each design its own (`key`). */
export function useBladeTryOut(design: BladeConfig, bladeLength: number) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const demoRef = useRef<BladeDemo | null>(null);
  const wakeRef = useRef<() => void>(() => {});
  const [isOn, setIsOn] = useState(true);
  const still = useReducedMotion();
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);

  useEffect(() => {
    const demo = (demoRef.current ??= new BladeDemo(new BladeEngine(), design));
    const light = new BladeLight();
    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round((bladeLength + MARGIN * 2) * dpr);
      const height = Math.round((THICKNESS + MARGIN * 2) * dpr);
      if (canvas.width !== height || canvas.height !== width) {
        canvas.width = height;
        canvas.height = width;
      }
      // The light draws from left to right; turned, the first LED sits on the hilt.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, height, width);
      ctx.setTransform(0, -1, 1, 0, 0, width);
      light.draw(ctx, demo.engine.leds, {
        look,
        startX: MARGIN * dpr,
        length: bladeLength * dpr,
        centerY: height / 2,
        radius: (THICKNESS * dpr) / 2,
        width,
        height,
        haloScale: reduceBloom ? 0.4 : 1,
        fadeAtEdges: true,
      });
    };

    let raf = 0;
    let last = 0;
    let until = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      demo.step(Math.min(48, now - last));
      last = now;
      draw();
      if (demo.busy) until = now + AFTER_PRESS_MS;
      if (still && now > until) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const wake = () => {
      until = performance.now() + AFTER_PRESS_MS;
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;
    draw();
    if (!still) wake();
    return () => cancelAnimationFrame(raf);
  }, [design, bladeLength, still, look, reduceBloom]);

  const act = useCallback((what: (demo: BladeDemo) => void) => {
    const demo = demoRef.current;
    if (!demo) return;
    what(demo);
    const { state } = demo.engine;
    setIsOn(state !== BladeState.OFF && state !== BladeState.RETRACTING);
    wakeRef.current();
  }, []);

  return { canvasRef, bladeLength, design, isOn, act };
}

type TryOut = ReturnType<typeof useBladeTryOut>;

/** The saber, standing upright. */
export function TryOutSaber({ tryOut, hiltLength, label }: { tryOut: TryOut; hiltLength: number; label: string }): JSX.Element {
  const { canvasRef, bladeLength } = tryOut;
  return (
    <div className="relative flex flex-col items-center" role="img" aria-label={label}>
      <div className="pointer-events-none relative shrink-0" style={{ width: THICKNESS, height: bladeLength }}>
        <canvas
          ref={canvasRef}
          className="absolute max-w-none"
          style={{ left: -MARGIN, top: -MARGIN, width: THICKNESS + MARGIN * 2, height: bladeLength + MARGIN * 2 }}
        />
      </div>
      <HiltRenderer assemblyId="graflex" orientation="vertical" longAxisSize={hiltLength} accentOverride="rgb(178, 182, 192)" ariaLabel="" />
    </div>
  );
}

const BUTTON =
  'min-h-9 select-none rounded border px-3 text-ui-sm transition-colors hover:border-accent-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ';
const QUIET = 'border-border-light text-text-secondary hover:text-text-primary';
const LOUD = 'border-accent-border bg-accent-dim/40 text-accent';

/** Turn the blade on and off and set off all it reacts to. No sound. */
export function TryOutButtons({ tryOut }: { tryOut: TryOut }): JSX.Element {
  const { design, isOn, act } = tryOut;
  const actions = useMemo(() => demoActions(design), [design]);
  const held = actions.filter((a) => a.stop);
  return (
    <section className="space-y-2" aria-label="Try this blade" data-testid="gallery-try-out">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${BUTTON} ${LOUD} min-w-[88px]`}
          onClick={() => act((demo) => demo.power(!isOn))}
        >
          {isOn ? 'Retract' : 'Ignite'}
        </button>
        {actions.filter((a) => !a.stop).map((action) => (
          <button key={action.id} type="button" title={action.about} className={BUTTON + QUIET} onClick={() => act((demo) => demo.press(action))}>
            {action.label}
          </button>
        ))}
      </div>
      {held.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Hold these down">
          <span className="text-ui-sm text-text-secondary">Hold down:</span>
          {held.map((action) => <HoldButton key={action.id} action={action} act={act} />)}
        </div>
      )}
    </section>
  );
}

function HoldButton({ action, act }: { action: DemoAction; act: TryOut['act'] }): JSX.Element {
  const [held, setHeld] = useState(false);
  const heldRef = useRef(false);
  const set = (now: boolean) => {
    if (heldRef.current === now) return;
    heldRef.current = now;
    setHeld(now);
    act((demo) => (now ? demo.press(action) : demo.letGo(action)));
  };
  const isPress = (key: string) => key === ' ' || key === 'Enter';
  return (
    <button
      type="button"
      title={`${action.about}. Keep the button down for as long as it should last.`}
      className={BUTTON + (held ? LOUD : QUIET)}
      data-own-press
      onPointerDown={(e) => e.button === 0 && set(true)}
      onPointerUp={() => set(false)}
      onPointerLeave={() => set(false)}
      onPointerCancel={() => set(false)}
      onBlur={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!isPress(e.key)) return;
        e.preventDefault();
        set(true);
      }}
      onKeyUp={(e) => {
        if (!isPress(e.key)) return;
        e.preventDefault();
        set(false);
      }}
      // A click without a press comes from a screen reader or voice control.
      onClick={(e) => {
        if (e.detail !== 0) return;
        set(true);
        set(false);
      }}
    >
      {action.label}
    </button>
  );
}
