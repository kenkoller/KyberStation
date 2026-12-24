'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import type { BladeEngine, LEDArray } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useMouseSwing } from '@/hooks/useMouseSwing';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { paintAmbientTint } from '@/lib/blade/ambientLumaCoupling';
import { saturateRGB } from '@/lib/blade/colorMath';
import { BladeLight } from '@/lib/blade/light';
import { applyMotionGhost, clearGhost, MOTION_GHOST_SWING_THRESHOLD } from '@/lib/blade/motionGhost';
import { bladeWidth, DIFFUSION_TYPES, milkyTube } from '@/lib/blade/previewSaber';
import { inchPx, turnedTo } from '@/lib/blade/saberLayout';
import { drawShell } from '@/lib/blade/shell';
import { getThemeById, type CanvasTheme } from '@/lib/canvasThemes';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';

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
  if (lit === 0) return null;
  const [sr, sg, sb] = saturateRGB(r / lit, g / lit, b / lit, 0.25);
  return { r: sr, g: sg, b: sb };
}

interface BladeCanvasProps {
  engineRef: MutableRefObject<BladeEngine | null>;
  /** Stand the saber up, tip at the top. */
  vertical?: boolean;
}

export function BladeCanvas({ engineRef, vertical = false }: BladeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hiltRef = useRef<HTMLDivElement>(null);
  const painters = useRef<Painter[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const { hilt, hiltInches, blades, inches, startFrac } = useSaberPicture();
  const { tube, width: tubeWidth, tip, shape, showTube } = usePreviewSaberStore();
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
  // Moving the mouse over the blade swings it.
  const mouseSwing = useMouseSwing(engineRef);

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
  const inch = inchPx(long, startFrac);
  const start = (long * startFrac) / 1000;

  const draw = useCallback(() => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!engine || !canvas || !ctx || long < 1 || across < 1) return;

    const dpr = window.devicePixelRatio || 1;
    const cw = Math.round(long * dpr);
    const ch = Math.round(across * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const px = inch * dpr;
    const radius = (bladeWidth({ width: tubeWidth, shape }) / 2) * px;
    const plastic = DIFFUSION_TYPES.find((d) => d.id === tube) ?? DIFFUSION_TYPES[2]!;
    // Strips and plastic change how much light there is, so they scale it in linear light.
    const gain = ((STRIP_LIGHT[stripType] ?? 0.7) * plastic.brightnessMultiplier) / REFERENCE_LIGHT;
    const haloScale = reduceBloom ? 0.4 : 1;
    const swing = reducedMotion ? 0 : Math.max(0, Math.min(1, useBladeStore.getState().motionSim.swing / 100));

    blades.forEach((blade, i) => {
      if (blade.segment >= engine.topology.segments.length) return;
      const leds = engine.bladeLeds(blade.segment);
      const view = turnedTo(blade.heading, cw, ch);
      const [startX, centerY] = view.at(start * dpr + blade.x * px, ch / 2 + blade.y * px);
      // A flat blade has round side blades, if any.
      const flat = shape === 'sword' && (blade.heading === 'right' || blade.heading === 'left');
      const body = {
        startX,
        centerY,
        length: blade.length * px,
        radius: flat || shape === 'round' ? radius : (tubeWidth / 2) * px,
        tip,
        shape: flat ? shape : ('round' as const),
      };
      ctx.setTransform(...view.matrix);
      if (showTube) drawShell(ctx, { ...body, milky: milkyTube(tube) });

      const painter = (painters.current[i] ??= { light: new BladeLight(), ghost: document.createElement('canvas') });
      const drawn = painter.light.draw(ctx, leds, {
        ...body,
        look,
        width: view.width,
        height: view.height,
        brightness: (brightness / 100) * gain ** (1 / 2.2),
        diffusion: plastic.blurKernel / 6,
        haloScale,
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
    const crystal = engine.crystalColor;
    const level = Math.max(crystal.r, crystal.g, crystal.b) / 255;
    const full = (c: number) => Math.round(c / (level || 1));
    hiltRef.current?.style.setProperty('--hilt-crystal', `rgb(${full(crystal.r)},${full(crystal.g)},${full(crystal.b)})`);
    hiltRef.current?.style.setProperty('--hilt-crystal-level', level.toFixed(3));
  }, [engineRef, blades, long, across, inch, start, tube, tubeWidth, tip, shape, showTube, stripType, brightness, look, reduceBloom, reducedMotion]);

  // Pausing everything stops the picture; pausing the rest keeps the blade alive.
  useAnimationFrame(draw, { enabled: !isPaused || pauseScope === 'partial' });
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
            className="pointer-events-none absolute top-1/2 -translate-y-1/2"
            style={{ left: start - hiltInches * inch }}
            aria-hidden="true"
          >
            <HiltRenderer assembly={hilt} orientation="horizontal" longAxisSize={hiltInches * inch} ariaLabel="" />
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="blade-canvas absolute inset-0 h-full w-full"
          role="img"
          aria-label="Preview of your blade"
          onPointerMove={mouseSwing.handlePointerMove}
          onPointerEnter={mouseSwing.handlePointerEnter}
          onPointerLeave={mouseSwing.handlePointerLeave}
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
