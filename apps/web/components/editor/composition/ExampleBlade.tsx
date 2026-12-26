'use client';

import { useEffect, useRef, useState } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { BladeLight } from '@/lib/blade/light';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { smallBladeWidth } from '@/lib/blade/smallSaber';
import { Stage, type Show, type Still } from '@/lib/examples/show';
import { askForStill } from '@/lib/examples/stills';
import { GRAPHICS, sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';

const FPS = 30;
/** Room for the glow, in widths of the blade. */
const GLOW = 5;

export interface Play {
  /** Another number plays it from the start. */
  turn: number;
  /** Again and again, until told to stop. */
  loop: boolean;
}

/**
 * The saber on the card of an example. It stands still at the moment that says
 * the most, and plays the example with the code the saber would get.
 */
export function ExampleBlade({ design, show, seen, play, onEnd, length }: {
  design: BladeConfig;
  show: Show;
  /** On screen, or it was once. */
  seen: boolean;
  play: Play | null;
  onEnd: () => void;
  /** From the end of the hilt to the tip, in CSS pixels. */
  length: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const saber = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLSpanElement>(null);
  const light = useRef<BladeLight>();
  const [still, setStill] = useState<Still | null>(null);
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);
  const fps = useAccessibilityStore((s) => GRAPHICS[s.graphicsQuality].fps) ?? FPS;
  const end = useRef(onEnd);
  end.current = onEnd;

  const hilt = Math.round(length * 0.24);
  const blade = length - hilt;
  const thick = smallBladeWidth(hilt);
  const room = thick * GLOW;

  const draw = useRef<(picture: Still) => void>(() => {});
  draw.current = ({ leds, turn, say }) => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const dpr = sharpness();
    const width = Math.round((blade + room * 2) * dpr);
    const height = Math.round((thick + room * 2) * dpr);
    if (ctx.canvas.width !== width || ctx.canvas.height !== height) Object.assign(ctx.canvas, { width, height });
    ctx.clearRect(0, 0, width, height);
    (light.current ??= new BladeLight()).draw(ctx, leds, {
      look, width, height, startX: room * dpr, length: blade * dpr, centerY: height / 2, radius: (thick * dpr) / 2,
      haloScale: reduceBloom ? 0.4 : 1, fadeAtEdges: true,
    });
    if (saber.current) saber.current.style.transform = `rotate(${turn.toFixed(2)}deg)`;
    if (caption.current && caption.current.textContent !== say) caption.current.textContent = say;
  };

  useEffect(() => (seen ? askForStill(design, show, setStill) : undefined), [seen, design, show]);

  const playing = play !== null;
  useEffect(() => {
    if (still && !playing) draw.current(still);
  }, [still, playing, look, reduceBloom, length]);

  const turn = play?.turn;
  const loop = play?.loop;
  useEffect(() => {
    if (turn === undefined) return;
    const stage = new Stage(design, show);
    const each = 1000 / Math.min(fps, FPS);
    let last = performance.now();
    let frame = requestAnimationFrame(function next(now) {
      frame = requestAnimationFrame(next);
      // Half a picture early is on time: the screen's own pictures don't fall exactly on ours.
      if (now - last < each - 8) return;
      stage.step(Math.min(50, now - last));
      last = now;
      draw.current({ leds: stage.engine.leds, turn: stage.turn, say: stage.say });
      if (!stage.over) return;
      if (loop) return stage.rewind();
      cancelAnimationFrame(frame);
      end.current();
    });
    return () => cancelAnimationFrame(frame);
  }, [turn, loop, design, show, fps]);

  return (
    <>
      <div ref={saber} aria-hidden="true" className="flex items-center" style={{ width: length, transformOrigin: '30% 50%' }}>
        <HiltRenderer assemblyId={USUAL_SABER.hilt} orientation="horizontal" longAxisSize={hilt} accentOverride="rgb(178, 182, 192)" ariaLabel="" />
        <div className="pointer-events-none relative" style={{ width: blade, height: thick }}>
          <canvas ref={canvas} className="absolute max-w-none" style={{ width: blade + room * 2, height: thick + room * 2, left: -room, top: -room }} />
        </div>
      </div>
      <span ref={caption} aria-hidden="true" className="absolute bottom-1 left-2 text-ui-xs text-white/80" />
    </>
  );
}
