/** SVG outlines for the hilt drawing. The middle of the hilt is at x 0. */

export const n = (v: number) => String(Math.round(v * 100) / 100);
export const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** Where something at this angle round the hilt shows. 0 faces you, -90 is the lit edge. */
export const across = (r: number, angle: number) => r * Math.sin(rad(Math.max(-90, Math.min(90, angle))));

export const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
export const band = (r: number, y: number, h: number) => rect(-r, y, 2 * r, h);

export const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`;

/** An ellipse, `turn` degrees clockwise. */
export function oval(cx: number, cy: number, rx: number, ry: number, turn: number): string {
  const [dx, dy] = [rx * Math.cos(rad(turn)), rx * Math.sin(rad(turn))];
  const arc = `a${n(rx)} ${n(ry)} ${n(turn)} 1 0`;
  return `M${n(cx - dx)} ${n(cy - dy)}${arc} ${n(2 * dx)} ${n(2 * dy)}${arc} ${n(-2 * dx)} ${n(-2 * dy)}z`;
}

export const line = (points: ReadonlyArray<readonly [x: number, y: number]>) =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`;

export const polygon = (points: ReadonlyArray<readonly [x: number, y: number]>) =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}z`;

/** The same with every corner rounded off. */
export function blob(points: ReadonlyArray<readonly [x: number, y: number]>): string {
  const half = (i: number) => {
    const [a, b] = [points[i % points.length]!, points[(i + 1) % points.length]!];
    return `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`;
  };
  return `M${half(0)}${points.map((_, i) => { const [x, y] = points[(i + 1) % points.length]!; return `Q${n(x)} ${n(y)} ${half(i + 1)}`; }).join('')}z`;
}

/** A rectangle with round corners. */
export function pill(x: number, y: number, w: number, h: number, corner = 1): string {
  const c = Math.max(0, Math.min(corner, w / 2, h / 2));
  const [cw, ch] = [n(w - 2 * c), n(h - 2 * c)];
  const [p, m] = [n(c), n(-c)];
  return `M${n(x + c)} ${n(y)}h${cw}q${p} 0 ${p} ${p}v${ch}q0 ${p} ${m} ${p}h${n(2 * c - w)}q${m} 0 ${m} ${m}v${n(2 * c - h)}q0 ${m} ${p} ${m}z`;
}

const EVEN: readonly number[] = Array.from({ length: 9 }, (_, i) => -90 + i * 22.5);

/** A strip that winds round the hilt: `middle` is its height at each angle. Cut off at `y0` and `y1`. */
export function wound(r: number, y0: number, y1: number, thickness: number, middle: (angle: number) => number, angles = EVEN): string {
  const at = (a: number, off: number) => [across(r, a), Math.min(y1, Math.max(y0, middle(a) + off))] as const;
  return polygon([...angles.map((a) => at(a, -thickness / 2)), ...[...angles].reverse().map((a) => at(a, thickness / 2))]);
}

/** The same numbers every time, so a scratch stays where it is. */
export function chance(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}
