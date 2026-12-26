'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BladeEngine, BladeState, type BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { smallBladeWidth } from '@/lib/blade/smallSaber';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { paintWord } from '@/lib/air/paint';
import { BladeLight } from '@/lib/blade/light';
import { placeBlades, turnedTo, type Heading } from '@/lib/blade/saberLayout';
import { topologyOf } from '@/lib/saberSetup';
import { sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { BladeDemo, demoActions, type DemoAction } from './bladeDemo';

const FRAME_MS = 1000 / 30;
/** How long the blade keeps moving after a press when things should stay still. */
const AFTER_PRESS_MS = 1500;
/** Room around the blade for its glow. */
const MARGIN = 48;

/** The saber stands upright, so what points right in a drawing of it points up here. */
const STANDING: Record<Heading, Heading> = { right: 'up', left: 'down', up: 'left', down: 'right' };

/** Everything the blade and its buttons share. Give each design its own (`key`). */
export function useBladeTryOut(design: BladeConfig, room: number, shape: Preset['shape'], hiltLength: number) {
  const thickness = smallBladeWidth(hiltLength);
  const canvases = useRef<Array<HTMLCanvasElement | null>>([]);
  // A staff's two blades share the room there is.
  const bladeLength = shape === 'staff' ? Math.round(room / 2) : room;
  const { topology, blades } = useMemo(() => {
    const saber = topologyOf(shape && { shape }, design.ledCount);
    return {
      topology: saber,
      blades: placeBlades(saber, bladeLength, null).map(({ heading, length }) => ({ heading: STANDING[heading], length: Math.round(length) })),
    };
  }, [shape, design.ledCount, bladeLength]);
  const demoRef = useRef<BladeDemo | null>(null);
  const wakeRef = useRef<() => void>(() => {});
  const [isOn, setIsOn] = useState(true);
  const still = useReducedMotion();
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);

  useEffect(() => {
    const demo = (demoRef.current ??= new BladeDemo(new BladeEngine(topology), design));
    const lights = blades.map(() => new BladeLight());
    const drawBlade = (i: number) => {
      const canvas = canvases.current[i];
      const { heading, length } = blades[i]!;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const dpr = sharpness();
      const along = Math.round((length + MARGIN * 2) * dpr);
      const across = Math.round((thickness + MARGIN * 2) * dpr);
      const [w, h] = heading === 'up' || heading === 'down' ? [across, along] : [along, across];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { matrix, width, height } = turnedTo(heading, w, h);
      ctx.setTransform(...matrix);
      lights[i]!.draw(ctx, demo.engine.bladeLeds(i), {
        look,
        startX: MARGIN * dpr,
        length: length * dpr,
        centerY: height / 2,
        radius: (thickness * dpr) / 2,
        width,
        height,
        haloScale: reduceBloom ? 0.4 : 1,
        fadeAtEdges: true,
      });
      if (i === 0 && demo.engine.state === BladeState.ON) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const tall = Math.min(h, w * 1.2);
        paintWord(ctx, design, { look, x: 0, y: Math.max(0, h * 0.35 - tall / 2), width: w, height: tall, haloScale: reduceBloom ? 0.4 : 1 });
      }
    };
    const draw = () => blades.forEach((_, i) => drawBlade(i));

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
  }, [design, topology, blades, thickness, still, look, reduceBloom]);

  const act = useCallback((what: (demo: BladeDemo) => void) => {
    const demo = demoRef.current;
    if (!demo) return;
    what(demo);
    const { state } = demo.engine;
    setIsOn(state !== BladeState.OFF && state !== BladeState.RETRACTING);
    wakeRef.current();
  }, []);

  return { canvases, blades, hiltLength, thickness, design, isOn, act };
}

type TryOut = ReturnType<typeof useBladeTryOut>;

/** The saber, standing upright. */
export function TryOutSaber({ tryOut, label }: { tryOut: TryOut; label: string }): JSX.Element {
  const { canvases, blades, hiltLength, thickness } = tryOut;
  const parts = blades.map(({ heading, length }, i) => {
    const upright = heading === 'up' || heading === 'down';
    const [width, height] = upright ? [thickness, length] : [length, thickness];
    // Side blades leave the hilt a little below its top.
    const place = upright ? undefined : { top: hiltLength * 0.12, ...(heading === 'left' ? { right: '100%' } : { left: '100%' }) };
    return (
      <div key={heading} className={`pointer-events-none shrink-0 ${upright ? 'relative' : 'absolute'}`} style={{ width, height, ...place }}>
        <canvas
          ref={(canvas) => { canvases.current[i] = canvas; }}
          className="absolute max-w-none"
          style={{ left: -MARGIN, top: -MARGIN, width: width + MARGIN * 2, height: height + MARGIN * 2 }}
        />
      </div>
    );
  });
  const at = (...headings: Heading[]) => parts.filter((_, i) => headings.includes(blades[i]!.heading));
  return (
    <div className="relative flex flex-col items-center" role="img" aria-label={label}>
      {at('up')}
      <div className="relative">
        <HiltRenderer assemblyId="graflex" orientation="vertical" longAxisSize={hiltLength} accentOverride="rgb(178, 182, 192)" ariaLabel="" />
        {at('left', 'right')}
      </div>
      {at('down')}
    </div>
  );
}

const BUTTON =
  'min-h-9 select-none rounded border px-3 text-ui-sm transition-colors phone:min-h-11 hover:border-accent-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ';
const QUIET = 'border-border-light text-text-secondary hover:text-text-primary';
const LOUD = 'border-accent-border bg-accent-dim text-accent';

/** Turn the blade on and off and set off all it reacts to. No sound. */
export function TryOutButtons({ tryOut }: { tryOut: TryOut }): JSX.Element {
  const { design, blades, isOn, act } = tryOut;
  const actions = useMemo(() => demoActions(design, blades.length - 1), [design, blades]);
  const held = actions.filter((a) => a.stop);
  return (
    <section className="space-y-2" aria-label="Try this blade" data-testid="gallery-try-out">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${BUTTON} ${LOUD} min-w-[88px]`}
          onClick={() => act((demo) => demo.power(!isOn))}
        >
          {isOn ? 'Turn off' : 'Turn on'}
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
