'use client';

import { useEffect, useRef } from 'react';
import { BladeEngine, BladeState } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import type { HiltDesign } from '@/lib/hilts';
import { paintWord } from '@/lib/air/paint';
import { BladeLight } from '@/lib/blade/light';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playTrick, strikePose, trickFor } from '@/lib/blade/trick';
import { sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { smallBladeWidth } from '@/lib/blade/smallSaber';

/**
 * Neutral chrome tint applied to the hilt's accent parts. The design
 * intent is that the blade is the hero — hilts shouldn't compete with
 * vibrant color. A restrained cool silver reads as "metal" regardless
 * of what color the blade is.
 */
const NEUTRAL_HILT_ACCENT = 'rgb(178, 182, 192)';

export interface MiniSaberProps {
  /** Blade config (passed to BladeEngine). */
  config: BladeConfig;
  /** Hilt assembly id (e.g. "graflex", "mpp", "ren-vent"). */
  hiltId?: string;
  /** Any other hilt, such as one the user built. Wins over `hiltId`. */
  hilt?: HiltDesign;
  /** vertical = hilt at bottom, blade rising up. horizontal = hilt at left,
   *  blade extending right. Default vertical. */
  orientation?: 'vertical' | 'horizontal';
  /**
   * Which end of the saber the hilt sits on:
   *   - 'start' (default): natural — hilt at the "start" of the axis
   *     (bottom for vertical, left for horizontal), blade extends toward
   *     the "end" (up / right).
   *   - 'end': reversed — hilt at the "end" of the axis (top / right),
   *     blade extends toward the "start" (down / left). Used when we
   *     want a saber pointing back at the viewer or mirrored opposite
   *     another saber in the layout.
   *
   * The LED draw direction follows — LED 0 always sits next to the hilt.
   */
  hiltPosition?: 'start' | 'end';
  /** Blade length along its long axis, in CSS pixels. */
  bladeLength?: number;
  /** Blade thickness, in CSS pixels. Left out, it matches the hilt's size. */
  bladeThickness?: number;
  /** Hilt length along its long axis, in CSS pixels. */
  hiltLength?: number;
  /** Ignited-dwell time before retracting, in ms. Default 5400. */
  dwellMs?: number;
  /** Delay before the very first ignition, in ms. Default 0. Used by the
   *  array to stagger ignitions so all 8 don't fire simultaneously. */
  initialDelayMs?: number;
  /** When false, engine holds the ignited state forever (no retract/cycle). */
  cycle?: boolean;
  /**
   * When defined, overrides the self-cycle behavior — the blade is
   * ignited iff this is true, retracted otherwise. Toggle it externally
   * to drive the cycle from a parent (e.g. an array that synchronizes
   * all 8 sabers). Supersedes `cycle` + `initialDelayMs` when set.
   */
  controlledIgnited?: boolean;
  /**
   * When `false`, the engine warms up to the ignited steady state and
   * draws a single frame, then STOPS. The blade stays rendered but the
   * engine doesn't tick — zero per-frame CPU cost. When toggled back
   * to `true` (e.g. on hover), the engine resumes ticking from its
   * current state, so styles like fire / plasma / unstable come to
   * life. Default `true`.
   */
  animated?: boolean;
  /**
   * Target frame rate for the animated tick loop. Useful when rendering
   * many sabers at once (e.g. the landing-page array) where 60 fps per
   * card is overkill. Lower values skip frames — the RAF callback still
   * fires at the browser's native rate, but `engine.update()` +
   * `drawPixels()` only run when enough time has elapsed since the last
   * applied frame. Undefined = native rate. Minimum effective rate is
   * clamped to 1 fps.
   */
  fps?: number;
  /**
   * While `animated`, move the blade the way that shows it off: tilt it, swing
   * it, hit it. Stopping puts the blade back as it was.
   */
  trick?: boolean;
  /** Wait this long before the first move, so a row of sabers doesn't move as one. */
  trickDelayMs?: number;
  /** Extra container class. */
  className?: string;
  /** Optional aria-label; defaults to the hilt's assembly display name. */
  ariaLabel?: string;
}

/** Room around the blade for its halo, in blade thicknesses. */
const HALO_MARGIN = 7;

/**
 * A small saber: line-art hilt plus a live blade. It draws with the same
 * light model as the editor and runs the same generated code, so a gallery
 * card matches what opens when you click it.
 *
 * The canvas is larger than the blade, to hold the halo, and overlaps its
 * surroundings; the layout box is only the blade itself.
 */
export function MiniSaber({
  config,
  hiltId,
  hilt,
  orientation = 'vertical',
  hiltPosition = 'start',
  bladeLength = 600,
  hiltLength = 120,
  bladeThickness = smallBladeWidth(hiltLength),
  dwellMs = 5400,
  initialDelayMs = 0,
  cycle = true,
  controlledIgnited,
  animated = true,
  fps,
  trick = false,
  trickDelayMs = 0,
  className,
  ariaLabel,
}: MiniSaberProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BladeEngine | null>(null);
  const drawPixelsRef = useRef<() => void>(() => {});
  const configRef = useRef(config);
  configRef.current = config;
  const animatedRef = useRef(animated);
  animatedRef.current = animated;
  const controlledRef = useRef(controlledIgnited);
  controlledRef.current = controlledIgnited;
  const isControlled = controlledIgnited !== undefined;
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);

  const drawOptionsRef = useRef({ look, reduceBloom });
  drawOptionsRef.current = { look, reduceBloom };

  const isVertical = orientation === 'vertical';
  const margin = Math.round(bladeThickness * HALO_MARGIN);

  // ─── Engine setup + initial draw (mount-once) ────────────────────────────
  //
  // Creates a BladeEngine, warms it up to the ignited steady-state
  // (or keeps it retracted if controlledIgnited=false), paints one
  // frame, then exits. The RAF tick loop lives in a separate effect
  // below so we can stop/start it as the caller toggles `animated`.
  useEffect(() => {
    const engine = new BladeEngine();
    engineRef.current = engine;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const light = new BladeLight();
    applyDesign(engine, configRef.current);

    const startIgnited = isControlled
      ? controlledRef.current === true
      : cycle === false || initialDelayMs <= 0;
    if (startIgnited) {
      lightUp(engine, configRef.current);
      strikePose(engine, configRef.current);
    }

    drawPixelsRef.current = () => {
      const { look, reduceBloom } = drawOptionsRef.current;
      const dpr = sharpness();
      const along = Math.round((bladeLength + margin * 2) * dpr);
      const across = Math.round((bladeThickness + margin * 2) * dpr);
      const w = isVertical ? across : along;
      const h = isVertical ? along : across;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      // The light model draws from left to right; turn that so LED 0 always
      // sits next to the hilt.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (isVertical) {
        if (hiltPosition === 'end') ctx.setTransform(0, 1, -1, 0, w, 0);
        else ctx.setTransform(0, -1, 1, 0, 0, h);
      } else if (hiltPosition === 'end') {
        ctx.setTransform(-1, 0, 0, -1, w, h);
      }
      light.draw(ctx, (engineRef.current ?? engine).leds, {
        look,
        startX: margin * dpr,
        length: bladeLength * dpr,
        centerY: across / 2,
        radius: (bladeThickness * dpr) / 2,
        width: along,
        height: across,
        haloScale: reduceBloom ? 0.4 : 1,
        fadeAtEdges: true,
      });
      if (engineRef.current?.state === BladeState.ON) {
        // Upright, beside the hilt on a standing saber's upper half.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const tall = isVertical ? Math.min(h, w * 1.2) : h;
        paintWord(ctx, configRef.current, {
          look, x: 0, y: isVertical ? (hiltPosition === 'end' ? h * 0.65 : h * 0.35) - tall / 2 : 0, width: w, height: tall, haloScale: reduceBloom ? 0.4 : 1,
        });
      }
    };
    drawPixelsRef.current();

    return () => {
      engineRef.current = null;
    };
  // Engine mounts once per MiniSaber. Config + controlled state flow
  // in via refs without re-subscribing.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new design, look or setting shows at once, also on a still card.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    applyDesign(engine, config);
    if (!animatedRef.current) {
      engine.update(0, config);
      drawPixelsRef.current();
    }
  }, [config, look, reduceBloom]);

  // ─── RAF tick loop (only when `animated` is true) ────────────────────────
  //
  // When animated=false the engine freezes on its last-drawn frame,
  // costing zero CPU per frame. When animated flips to true (e.g.
  // hover), we start a fresh RAF loop that picks up from the engine's
  // current state — no retract/re-ignite, no flash.
  useEffect(() => {
    if (!animated) return;
    const engine = engineRef.current;
    if (!engine) return;

    let cancelled = false;
    let raf = 0;
    let lastTime = performance.now();
    let lastAppliedTime = lastTime;
    let cycleStart = performance.now() + initialDelayMs;
    let retractScheduled = false;
    let igniteScheduledAt = 0;
    let firstIgnited = initialDelayMs <= 0 || cycle === false;
    let lastControlled: boolean | undefined = isControlled
      ? controlledRef.current
      : undefined;

    // When `fps` is set, skip RAF frames until enough time has elapsed
    // to hit the target cadence. The callback still fires at the
    // browser's native rate; engine.update + drawPixels only run on
    // passes that cross the threshold. Undefined fps = native rate.
    const targetFrameMs = fps && fps > 0 ? 1000 / Math.max(1, fps) : 0;
    const move = trick ? trickFor(configRef.current) : null;
    let moved = -trickDelayMs;

    const tick = (time: number) => {
      if (cancelled) return;

      if (targetFrameMs > 0 && time - lastAppliedTime < targetFrameMs) {
        raf = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(48, time - lastTime);
      lastTime = time;
      lastAppliedTime = time;

      if (isControlled) {
        const want = controlledRef.current;
        if (want !== undefined && want !== lastControlled) {
          if (want) engine.ignite();
          else engine.retract();
          lastControlled = want;
        }
      } else {
        if (!firstIgnited && time >= cycleStart) {
          engine.ignite();
          firstIgnited = true;
        }

        if (cycle && firstIgnited) {
          const elapsed = time - cycleStart;
          if (!retractScheduled && elapsed > dwellMs) {
            engine.retract();
            retractScheduled = true;
            igniteScheduledAt =
              time + (configRef.current.retractionMs ?? 420) + 60;
          }
          if (retractScheduled && time >= igniteScheduledAt) {
            engine.ignite();
            retractScheduled = false;
            cycleStart = time + (configRef.current.ignitionMs ?? 320);
          }
        }
      }

      if (move) {
        moved += dt;
        if (moved > 0) playTrick(engine, move, moved, dt);
      }
      engine.update(dt, configRef.current);

      drawPixelsRef.current();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      // Nothing left to redraw when the whole saber is going away.
      if (!move || engineRef.current === null) return;
      const rested = new BladeEngine();
      applyDesign(rested, configRef.current);
      lightUp(rested, configRef.current);
      strikePose(rested, configRef.current);
      engineRef.current = rested;
      drawPixelsRef.current();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animated, fps, trick, trickDelayMs]);

  // Flex direction reflects hiltPosition. For vertical, `flex-col-reverse`
  // puts the first child (hilt) at the bottom (hiltPosition='start');
  // `flex-col` puts it at the top (hiltPosition='end'). Analogous for
  // horizontal: `flex-row` = hilt at left (start), `flex-row-reverse` =
  // hilt at right (end).
  const flexDirection = isVertical
    ? hiltPosition === 'end'
      ? 'flex-col'
      : 'flex-col-reverse'
    : hiltPosition === 'end'
      ? 'flex-row-reverse'
      : 'flex-row';

  return (
    <div
      className={`relative flex items-center justify-center ${flexDirection} ${className ?? ''}`}
      {...(ariaLabel ? { role: 'img', 'aria-label': ariaLabel } : {})}
    >
      {/* Hilt — mirrored via CSS when hiltPosition='end' so the emitter
          always faces the blade. The SVG itself always draws with
          emitter at the "start" end; the outer transform flips it
          when we render the hilt on the opposite side. */}
      <div
        className="shrink-0"
        style={{
          transform:
            hiltPosition === 'end'
              ? isVertical
                ? 'scaleY(-1)'
                : 'scaleX(-1)'
              : undefined,
        }}
      >
        <HiltRenderer
          assemblyId={hiltId}
          assembly={hilt}
          orientation={orientation}
          longAxisSize={hiltLength}
          accentOverride={NEUTRAL_HILT_ACCENT}
          ariaLabel=""
        />
      </div>
      {/* Blade: the box is the blade, the canvas adds room for the halo. */}
      <div
        aria-hidden="true"
        className="relative shrink-0 pointer-events-none"
        style={{
          width: isVertical ? bladeThickness : bladeLength,
          height: isVertical ? bladeLength : bladeThickness,
        }}
      >
        <canvas
          ref={canvasRef}
          className="absolute max-w-none"
          style={{
            width: (isVertical ? bladeThickness : bladeLength) + margin * 2,
            height: (isVertical ? bladeLength : bladeThickness) + margin * 2,
            left: -margin,
            top: -margin,
          }}
        />
      </div>
    </div>
  );
}
