import { createIgnition, createRetraction } from '@kyberstation/engine';
import { BUILT, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS } from '@kyberstation/codegen';
import type { ReactNode } from 'react';

// Pictures for the ignitions and retractions that exist only as ProffieOS
// code, made by running them: the blade lies flat with the hilt on the left,
// time goes down.

interface Strip { thumbnail: ReactNode; label: string }

const COLUMNS = 28;
const ROWS = 12;
/** Brightness from which each shade is used. */
const SHADES = [{ from: 0.1, opacity: 0.25 }, { from: 0.4, opacity: 0.55 }, { from: 0.75, opacity: 1 }];
const [LEFT, TOP, WIDTH, HEIGHT] = [8, 8, 84, 44];
/** These wait for a swing to show what they are about. */
const SWUNG = ['whip-crack', 'flick-off'];

const made = new Map<string, Strip | null>();

function draw(id: string, kind: 'ignition' | 'retraction'): ReactNode {
  const animation = kind === 'ignition' ? createIgnition(id) : createRetraction(id);
  const context = { swingSpeed: SWUNG.includes(id) ? 1 : 0, bladeAngle: 0, twistAngle: 0 };
  const paths = SHADES.map(() => '');
  const [w, h] = [WIDTH / COLUMNS, HEIGHT / ROWS];
  for (let row = 0; row < ROWS; row++) {
    const done = (row + 0.5) / ROWS;
    const shadeAt = (column: number) => {
      const lit = animation.getMask(column / (COLUMNS - 1), kind === 'ignition' ? done : 1 - done, context);
      return SHADES.filter((s) => lit >= s.from).length - 1;
    };
    for (let from = 0; from < COLUMNS;) {
      const shade = shadeAt(from);
      let to = from + 1;
      while (to < COLUMNS && shadeAt(to) === shade) to++;
      if (shade >= 0) {
        paths[shade] += `M${(LEFT + from * w).toFixed(1)} ${(TOP + row * h).toFixed(1)}h${((to - from) * w).toFixed(1)}v${(h * 0.8).toFixed(1)}h-${((to - from) * w).toFixed(1)}z`;
      }
      from = to;
    }
  }
  return (
    <svg viewBox="0 0 100 60" width="100" height="60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      {paths.map((d, i) => d && <path key={i} d={d} fill="rgb(var(--accent))" fillOpacity={SHADES[i]!.opacity} />)}
    </svg>
  );
}

const STEPS_PICTURE = (
  <svg viewBox="0 0 100 60" width="100" height="60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10 14h38v9h-38zM32 26h30v9h-30zM54 38h36v9h-36z" fill="rgb(var(--accent))" />
    <path d="M10 53h80" stroke="rgb(var(--accent) / 0.4)" strokeWidth="2" />
  </svg>
);

/** Null for the ones that have a drawn picture. */
export function filmStrip(id: string, kind: 'ignition' | 'retraction'): Strip | null {
  if (id === BUILT) return { thumbnail: STEPS_PICTURE, label: 'Build Your Own' };
  const key = `${kind}:${id}`;
  if (!made.has(key)) {
    const known = (kind === 'ignition' ? SIGNATURE_IGNITIONS : SIGNATURE_RETRACTIONS).some((s) => s.id === id);
    made.set(key, known ? { thumbnail: draw(id, kind), label: id } : null);
  }
  return made.get(key) ?? null;
}
