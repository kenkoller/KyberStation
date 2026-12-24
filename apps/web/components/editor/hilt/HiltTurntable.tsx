'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { RGB } from '@kyberstation/engine';
import { HiltStage } from '@/components/editor/blade3d/HiltStage';
import type { HiltDesign } from '@/lib/hilts';

/** A little from the side, so it is clear at once that it has depth. */
const START = { round: -26, roll: 16 };
/** Degrees for one press of an arrow key, and for one pixel of a drag. */
const [STEP, PER_PIXEL] = [10, 0.45];
const KEYS: Record<string, [round: number, roll: number]> = {
  ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP],
};

/** The hilt in 3D, to turn with a drag or the arrow keys. Nothing moves by itself. */
export function HiltTurntable({ hilt, name, crystal }: { hilt: HiltDesign; name: string; crystal: RGB | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<HiltStage | null>(null);
  const [failed, setFailed] = useState(false);
  const angle = useRef({ ...START });

  useEffect(() => {
    const el = canvas.current!;
    let made: HiltStage;
    try {
      made = new HiltStage(el);
    } catch {
      setFailed(true);
      return;
    }
    const fit = () => made.resize(el.clientWidth, el.clientHeight, window.devicePixelRatio);
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    fit();
    made.turn(angle.current.round, angle.current.roll);
    setStage(made);
    return () => {
      watch.disconnect();
      made.dispose();
    };
  }, []);

  useEffect(() => stage?.show(hilt), [stage, hilt]);
  // After `show`, which starts with the light off.
  useEffect(() => stage?.light(crystal), [stage, hilt, crystal]);

  const turn = (round: number, roll: number) => {
    const now = angle.current;
    now.round += round;
    now.roll += roll;
    stage?.turn(now.round, now.roll);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Home') turn(START.round - angle.current.round, START.roll - angle.current.roll);
    else if (KEYS[e.key]) turn(...KEYS[e.key]!);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const drag = (e: PointerEvent) => {
    if (e.buttons & 1) turn(e.movementX * PER_PIXEL, e.movementY * PER_PIXEL);
  };

  if (failed) return <p role="alert" className="p-4 text-ui-sm text-text-secondary">This browser can&apos;t show 3D here. The flat picture shows the same hilt.</p>;
  return (
    <div role="group" tabIndex={0} data-help="hilt-turn" aria-label={`${name} hilt in 3D. The arrow keys turn it.`} onKeyDown={keys}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag}
      // Up and down still scrolls the page on a phone.
      className="h-full w-full cursor-grab touch-pan-y select-none rounded outline-none focus-visible:ring-1 focus-visible:ring-accent active:cursor-grabbing">
      <canvas ref={canvas} aria-hidden className="block h-full w-full" />
    </div>
  );
}
