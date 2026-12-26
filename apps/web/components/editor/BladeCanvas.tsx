'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import type { BladeEngine, LEDArray } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useSwingByDrag } from '@/hooks/useSwingByDrag';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { paintAmbientTint } from '@/lib/blade/ambientLumaCoupling';
import { BladeLight } from '@/lib/blade/light';
import { applyMotionGhost, clearGhost, MOTION_GHOST_SWING_THRESHOLD } from '@/lib/blade/motionGhost';
import { bladeBody, DIFFUSION_TYPES, inchesUp, milkyTube } from '@/lib/blade/previewSaber';
import { inchPx, shareOfWidth, turnedTo } from '@/lib/blade/saberLayout';
import { drawShell } from '@/lib/blade/shell';
import { getThemeById, type CanvasTheme } from '@/lib/canvasThemes';
import { glowSpots, sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { drawnPictures } from '@/lib/drawnPictures';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';
import { crystalGlow } from '@/lib/ledColor';

// ─── The saber in the preview ───
//
// Three layers on one scale, in inches: the ruler, the hilt, and on top the
// light, so the glow falls on the metal as well. Which LEDs are lit is up to
// the engine and how their light looks up to `lib/blade/light.ts`.

/** How bright the strips and LEDs a blade can have are, next to one strip. */
const STRIP_LIGHT: Record<string, number> = {
  single: 0.7, 'dual-neo': 1.4, 'tri-neo': 2, 'quad-neo': 2, 'penta-neo': 2,
  'tri-cree': 0.7, 'quad-cree': 0.85, 'penta-cree': 1,
};
/** One strip in a medium tube: what the looks are tuned for. */
const REFERENCE_LIGHT = 0.7 * 0.85;

/** What is kept from frame to frame, one for each blade. */
interface Painter {
  light: BladeLight;
  ghost: HTMLCanvasElement;
}

/** The average color of the lit LEDs. */
function litColor(leds: LEDArray): { r: number; g: number; b: number } | null {
  let r = 0, g = 0, b = 0, lit = 0;
  for (let i = 0; i < leds.count; i++) {
    const [lr, lg, lb] = [leds.getR(i), leds.getG(i), leds.getB(i)];
    if (lr + lg + lb <= 1) continue;
    r += lr; g += lg; b += lb; lit++;
  }
  return lit === 0 ? null : { r: r / lit, g: g / lit, b: b / lit };
}

interface BladeCanvasProps {
  engineRef: MutableRefObject<BladeEngine | null>;
  /** Stand the saber up, tip at the top. */
  vertical?: boolean;
  /** Tells how much of the width the saber takes, for what has to line up with it. */
  onShare?: (share: number) => void;
}

export function BladeCanvas({ engineRef, vertical = false, onShare }: BladeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hiltRef = useRef<HTMLDivElement>(null);
  const painters = useRef<Painter[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const { hilt, hiltInches, blades, inches, startFrac } = useSaberPicture();
  const saber = usePreviewSaberStore();
  const { tube, showTube } = saber;
  const stripType = useBladeStore((s) => s.config.stripType ?? 'single');
  const brightness = useUIStore((s) => s.brightness);
  const canvasTheme = useUIStore((s) => s.canvasTheme);
  const showGrid = useUIStore((s) => s.showGrid);
  const isPaused = useUIStore((s) => s.isPaused);
  const pauseScope = useUIStore((s) => s.pauseScope);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);
  const look = useBladeLookStore((s) => s.look);
  const theme = useMemo(() => getThemeById(canvasTheme), [canvasTheme]);
  const swing = useSwingByDrag();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const w = Math.floor(container.clientWidth);
      const h = Math.floor(container.clientHeight);
      setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
    };
    // Dragging a divider fires many times a frame: measure once.
    let waiting = 0;
    const observer = new ResizeObserver(() => {
      waiting ||= requestAnimationFrame(() => {
        waiting = 0;
        measure();
      });
    });
    observer.observe(container);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(waiting);
    };
  }, []);

  // Along the saber and across it. A standing saber is a lying one, turned.
  const [long, across] = vertical ? [box.h, box.w] : [box.w, box.h];
  const share = shareOfWidth(blades, startFrac, long, across);
  const inch = inchPx(long * share, startFrac);
  const start = long * ((1 - share) / 2 + (share * startFrac) / 1000);
  useEffect(() => onShare?.(share), [onShare, share]);
  // In a low picture the saber moves down a little, so a curved blade isn't cut off.
  const middle = across / 2 + Math.max(0, Math.min(across / 4, inchesUp(bladeBody(saber)) * inch + 6 - across / 2));

  const draw = useCallback(() => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!engine || !canvas || !ctx || long < 1 || across < 1) return;
    drawnPictures.count += 1;

    const dpr = sharpness();
    const cw = Math.round(long * dpr);
    const ch = Math.round(across * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const px = inch * dpr;
    const plastic = DIFFUSION_TYPES.find((d) => d.id === tube) ?? DIFFUSION_TYPES[2]!;
    // Strips and plastic change how much light there is, so they scale it in linear light.
    const gain = ((STRIP_LIGHT[stripType] ?? 0.7) * plastic.brightnessMultiplier) / REFERENCE_LIGHT;
    const haloScale = reduceBloom ? 0.4 : 1;
    const swing = reducedMotion ? 0 : Math.max(0, Math.min(1, useBladeStore.getState().motionSim.swing / 100));

    blades.forEach((blade, i) => {
      if (blade.segment >= engine.topology.segments.length) return;
      const leds = engine.bladeLeds(blade.segment);
      const view = turnedTo(blade.heading, cw, ch);
      const [startX, centerY] = view.at(start * dpr + blade.x * px, middle * dpr + blade.y * px);
      const { halfWidth, tip, flat } = bladeBody(saber, blade.heading);
      const body = { startX, centerY, length: blade.length * px, radius: halfWidth * px, tip, flat };
      ctx.setTransform(...view.matrix);
      if (showTube) drawShell(ctx, { ...body, milky: milkyTube(tube) });

      const painter = (painters.current[i] ??= { light: new BladeLight(), ghost: document.createElement('canvas') });
      const drawn = painter.light.draw(ctx, leds, {
        ...body,
        look,
        back: flat && engine.backEdge,
        showCover: showTube,
        width: view.width,
        height: view.height,
        brightness: (brightness / 100) * gain,
        reach: plastic.reach,
        haloScale,
        haloSpots: glowSpots(),
      });

      // Swinging leaves a short trail of the halo behind.
      if (drawn && swing > MOTION_GHOST_SWING_THRESHOLD) {
        applyMotionGhost(ctx, {
          swing,
          mip0Canvas: drawn.halo,
          mip0Def: { w: drawn.halo.width, h: drawn.halo.height },
          bloomAlphaScale: haloScale,
          cw: view.width,
          ch: view.height,
          ghost: painter.ghost,
        });
      } else {
        clearGhost(painter.ghost);
      }

      // The blade lights the room a little.
      const color = drawn && litColor(leds);
      if (color) paintAmbientTint(ctx, { avgBloomLum: drawn.ambient, activeCount: 1, bladeColor: color, cw: view.width, ch: view.height, reduceBloom });
    });

    // The crystal chamber: HiltRenderer reads these two.
    const crystal = crystalGlow(engine.crystalColor);
    hiltRef.current?.style.setProperty('--hilt-crystal', crystal.color);
    hiltRef.current?.style.setProperty('--hilt-crystal-level', crystal.level.toFixed(3));
  }, [engineRef, blades, long, across, middle, inch, start, saber, tube, showTube, stripType, brightness, look, reduceBloom, reducedMotion]);

  // Pausing everything stops the picture; pausing the rest keeps the blade alive.
  // Paused, it still shows a new color or another look.
  useAnimationFrame(draw, { maxFps: isPaused && pauseScope !== 'partial' ? 10 : undefined });
  // A change while paused, such as another size, has to show as well.
  useEffect(() => draw(), [draw]);

  const place: CSSProperties = vertical
    ? { width: long, height: across, transformOrigin: '0 0', transform: `translateY(${long}px) rotate(-90deg)` }
    : { width: '100%', height: '100%' };

  return (
    <div ref={containerRef} className="relative h-full w-full min-h-0 overflow-hidden" style={{ background: theme.bgColor }}>
      <div className="absolute left-0 top-0" style={place}>
        {showGrid && <Ruler width={long} height={across} start={start} inch={inch} inches={inches} theme={theme} turned={vertical} />}
        {hilt && inch > 0 && (
          <div
            ref={hiltRef}
            className="pointer-events-none absolute -translate-y-1/2"
            style={{ top: middle, left: start - hiltInches * inch }}
            aria-hidden="true"
          >
            <HiltRenderer assembly={hilt} orientation="horizontal" longAxisSize={hiltInches * inch} ariaLabel="" />
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`blade-canvas absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing ${vertical ? 'touch-pan-x' : 'touch-pan-y'}`}
          role="img"
          aria-label="Preview of your blade"
          {...swing}
        />
      </div>
      {!vertical && <div className="absolute left-2 top-2 font-mono text-ui-sm text-text-muted">{inches}" blade</div>}
    </div>
  );
}

interface RulerProps { width: number; height: number; start: number; inch: number; inches: number; theme: CanvasTheme; turned: boolean }

/** Inches along the blade: a tick for each, a line and a number every six. */
function Ruler({ width, height, start, inch, inches, theme, turned }: RulerProps) {
  if (inch <= 0) return null;
  const marks = Array.from({ length: Math.floor(inches) + 1 }, (_, i) => ({ i, x: start + i * inch, major: i % 6 === 0 }));
  return (
    <svg className="absolute inset-0" width={width} height={height} aria-hidden="true">
      {marks.map(({ i, x, major }) => (
        <line key={i} x1={x} x2={x} y1={0} y2={major ? height : 8} stroke={major ? theme.gridColor : theme.gridLabelColor} />
      ))}
      {!turned && marks.filter(({ i, major }) => major && i > 0).map(({ i, x }) => (
        <text key={i} x={x + 4} y={height - 6} fill={theme.gridLabelColor} className="font-mono text-ui-xs">{i}"</text>
      ))}
    </svg>
  );
}
