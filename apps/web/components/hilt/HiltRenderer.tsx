'use client';
import { memo, useId, type CSSProperties } from 'react';
import type { RGB } from '@kyberstation/engine';

import { drawHilt, getAssembly, pictureWidth, type HiltDesign, type HiltDrawing, type Layer, type Paint } from '@/lib/hilts';

interface HiltRendererProps {
  /** A hilt that comes with KyberStation. */
  assemblyId?: string;
  /** Any other hilt; wins over `assemblyId`. Keep it the same object while it doesn't change. */
  assembly?: HiltDesign & { displayName?: string };
  /** Length in CSS pixels, from the blade end to the other end. */
  longAxisSize?: number;
  /** Upright with the blade end up, or lying down with the blade end to the right. */
  orientation?: 'vertical' | 'horizontal';
  /** One color for all clamps, bands and buttons. */
  accentOverride?: string;
  /**
   * What the crystal chamber shows, as an LED would: black or null is off. To
   * change it many times a second, set `--hilt-crystal` (a color) and
   * `--hilt-crystal-level` (0-1) on the svg instead of rendering again.
   */
  crystalLight?: RGB | null;
  className?: string;
  /** Default is the hilt's name. Empty hides the picture from screen readers. */
  ariaLabel?: string;
}

/** A hilt as one SVG, drawn from its parts. */
export function HiltRenderer({
  assemblyId,
  assembly,
  longAxisSize = 96,
  orientation = 'vertical',
  accentOverride,
  crystalLight,
  className,
  ariaLabel,
}: HiltRendererProps) {
  const id = useId().replace(/\W/g, '');
  const named = assembly ?? (assemblyId ? getAssembly(assemblyId) : undefined);
  const drawing = named && drawHilt(named, longAxisSize, accentOverride);
  if (!drawing) return null;

  const across = pictureWidth(drawing);
  const { height } = drawing;
  const lying = orientation === 'horizontal';
  const size = { long: longAxisSize, short: (longAxisSize * across) / height };
  const level = crystalLight ? Math.max(crystalLight.r, crystalLight.g, crystalLight.b) / 255 : 0;
  const full = (c: number) => Math.round(c / (level || 1));
  const light = crystalLight && level > 0
    ? { '--hilt-crystal': `rgb(${full(crystalLight.r)},${full(crystalLight.g)},${full(crystalLight.b)})`, '--hilt-crystal-level': level.toFixed(3) }
    : {};

  return (
    <svg
      // Share cards use the markup as a picture of its own.
      xmlns="http://www.w3.org/2000/svg"
      viewBox={lying ? `0 0 ${height} ${across}` : `0 0 ${across} ${height}`}
      width={lying ? size.long : size.short}
      height={lying ? size.short : size.long}
      className={className}
      style={light as CSSProperties}
      {...(ariaLabel === ''
        ? { 'aria-hidden': true, role: 'presentation' as const }
        : { role: 'img' as const, 'aria-label': ariaLabel ?? `${named.displayName ?? 'Your'} hilt` })}
    >
      <Picture id={id} drawing={drawing} place={lying ? `matrix(0 1 -1 0 ${height} ${across / 2})` : `translate(${across / 2} 0)`} />
    </svg>
  );
}

/** Everything but the crystal's light, so a change of that light leaves it alone. */
const Picture = memo(function Picture({ id, drawing, place }: { id: string; drawing: HiltDrawing; place: string }) {
  const paint = (fill: string | undefined) => (fill?.startsWith('@') ? `url(#${id}-${fill.slice(1)})` : fill ?? 'none');
  const shape = (layer: Layer, key: number) => (
    <path key={key} d={layer.d} fill={paint(layer.fill)} opacity={layer.opacity}
      {...(layer.line ? { stroke: layer.line, strokeWidth: layer.width, strokeLinecap: 'round' as const } : {})} />
  );
  return (
    <>
      <defs>
        {drawing.paints.map(([name, p]) => <Gradient key={name} id={`${id}-${name}`} paint={p} />)}
        {drawing.groups.some((g) => g.crystals.length > 0) && (
          <radialGradient id={`${id}-crystal`}>
            {GLOW.map(([at, opacity]) => <stop key={at} offset={at} style={{ stopColor: CRYSTAL, stopOpacity: opacity }} />)}
          </radialGradient>
        )}
      </defs>
      <g transform={place}>
        {drawing.groups.map((g, i) => (
          <g key={i} transform={g.transform}>
            {g.layers.map(shape)}
            {g.crystals.map((c, k) => (
              <g key={`c${k}`}>
                <g style={LIT}>
                  <path d={c.room} fill={`url(#${id}-crystal)`} opacity={0.9} />
                  <path d={c.shape} style={{ fill: CRYSTAL }} />
                  <path d={c.core} fill="#fff" opacity={0.82} />
                </g>
                {c.front.map(shape)}
                <g style={LIT}>
                  {c.rim && <path d={c.room} style={{ stroke: CRYSTAL }} fill="none" strokeWidth={0.8} opacity={0.75} />}
                  <ellipse cx={0} cy={c.halo.cy} rx={c.halo.rx} ry={c.halo.ry} fill={`url(#${id}-crystal)`} opacity={0.42} />
                </g>
              </g>
            ))}
          </g>
        ))}
      </g>
    </>
  );
});

const CRYSTAL = 'var(--hilt-crystal, #fff)';
/** Light gets weaker quickly at first, then slowly, so the glow has no edge. */
const GLOW = [[0, 1], [0.15, 0.78], [0.3, 0.5], [0.5, 0.22], [0.7, 0.08], [0.85, 0.025], [1, 0]] as const;
const LIT = { opacity: 'var(--hilt-crystal-level, 0)' };

function Gradient({ id, paint: { kind, stops } }: { id: string; paint: Paint }) {
  if (kind === 'lines') {
    return (
      <pattern id={id} width={60} height={4.7} patternUnits="userSpaceOnUse">
        <path d="M0 .3h60v.2h-60zM0 1.7h60v.3h-60zM0 3.6h60v.2h-60z" fill="#fff" opacity={0.09} />
        <path d="M0 1h60v.25h-60zM0 2.6h60v.2h-60zM0 4.2h60v.3h-60z" fill="#000" opacity={0.08} />
      </pattern>
    );
  }
  if (kind === 'grain') {
    return (
      <pattern id={id} width={16} height={90} x={-8} patternUnits="userSpaceOnUse">
        <path d="M1.5 0q1.6 22 0 45t0 45M5.6 0q-1.4 26 .4 48t-.4 42M9.4 0q1.8 18 -.2 40t.2 50M13.6 0q-1.2 24 .3 46t-.3 44" fill="none" stroke="#000" strokeWidth={0.55} opacity={0.42} />
        <path d="M3.4 0q1.2 24 .2 46t-.2 44M11.4 0q-1 20 .4 44t-.4 46" fill="none" stroke="#000" strokeWidth={1.3} opacity={0.16} />
        <path d="M2.4 0q1.4 24 0 46t0 44M7.6 0q-1 24 .4 46t-.4 44M15.2 0q-1 24 .3 46t-.3 44" fill="none" stroke="#fff" strokeWidth={0.5} opacity={0.16} />
      </pattern>
    );
  }
  if (kind === 'weave') {
    // Two threads over, two under, and each row one further.
    return (
      <pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse">
        <path d="M0 0h4v2h-4zM2 2h4v2h-4zM4 4h4v2h-4zM6 6h2v2h-2zM0 6h2v2h-2z" fill="#fff" opacity={0.17} />
        <path d="M4 0h4v2h-4zM6 2h2v2h-2zM0 2h2v2h-2zM0 4h4v2h-4zM2 6h4v2h-4z" fill="#000" opacity={0.3} />
        <path d="M0 1.7h8v.3h-8zM0 3.7h8v.3h-8zM0 5.7h8v.3h-8zM0 7.7h8v.3h-8z" fill="#000" opacity={0.35} />
      </pattern>
    );
  }
  const all = stops.map(([at, color, opacity], i) => <stop key={i} offset={at} stopColor={color} stopOpacity={opacity} />);
  return kind === 'dome'
    ? <radialGradient id={id} cx={0.5} cy={0.5} r={0.56} fx={0.34} fy={0.3}>{all}</radialGradient>
    : <linearGradient id={id} x1={0} y1={0} {...(kind === 'across' ? { x2: 1, y2: 0 } : { x2: 0, y2: 1 })}>{all}</linearGradient>;
}
