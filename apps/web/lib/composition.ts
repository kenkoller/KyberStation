import { REACTION_ACTIONS, REACTION_TRIGGERS, type TriggerInfo } from '@kyberstation/codegen';
import type { Reaction, StyleLayer } from '@kyberstation/engine';

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const rgb = (r: number, g: number, b: number) => ({ r, g, b });

export function newLayer(kind: StyleLayer['kind']): StyleLayer {
  if (kind === 'air') {
    return { id: newId(), kind, air: { show: 'words', text: 'HELLO' }, color: rgb(255, 255, 255), strength: 100, softness: 0, from: 0, to: 100 };
  }
  const place = kind === 'color' ? { from: 80, to: 100 } : { from: 50, to: 100 };
  return {
    id: newId(), kind, ...(kind === 'style' ? { style: 'aurora' } : {}),
    color: kind === 'color' ? rgb(255, 60, 0) : rgb(0, 255, 160),
    strength: 100, softness: 20, moves: 'none', speed: 12, ...place,
  };
}

/**
 * Behind the "?" of a trigger's own slider. Null when its name says it all;
 * tests/controlHelp.test.tsx wants an entry for each one that has a slider.
 */
export const AMOUNT_HELP: Partial<Record<Reaction['when'], string | null>> = {
  hardClash: 'How hard the hit has to be. Low answers to a tap, high only to a real blow.',
  clashes: null,
  swing: 'In degrees a second. A calm swing is around 200, a hard one 600 and more.',
  still: null,
  loud: 'How loud the saber has to be. It follows its own sound, not the noise around it.',
  on: null,
  battery: null,
  often: null,
  random: 'Low is now and then, high is nearly all the time.',
};

export const infoOf = (when: Reaction['when']): TriggerInfo =>
  REACTION_TRIGGERS.find((t) => t.id === when) ?? REACTION_TRIGGERS[0]!;

/** States can also be a condition: "while it points down". */
export const CONDITIONS = REACTION_TRIGGERS.filter((t) => t.kind === 'state');

export function newReaction(change: Partial<Reaction> = {}): Reaction {
  return {
    id: newId(), when: 'clash', do: 'color', color: rgb(255, 60, 0), place: 'new', at: 50, size: 40,
    strength: 100, holdMs: 100, fadeMs: 700, ...change,
  };
}

function whereText({ place, at }: Reaction): string {
  if (place === 'all') return 'all along the blade';
  if (place === 'new') return 'in a new spot each time';
  if (at <= 15) return 'at the hilt';
  if (at >= 85) return 'at the tip';
  return at >= 40 && at <= 60 ? 'in the middle' : `${Math.round(at)}% of the way up`;
}

function whenText(id: Reaction['when'], amount: number | undefined): string {
  const info = infoOf(id);
  const n = Math.round(amount ?? info.amount?.default ?? 0);
  switch (id) {
    case 'clashes': return `it has been hit ${n} times`;
    case 'still': return `you hold still for ${n} s`;
    case 'on': return `it has been on for ${n} s`;
    case 'battery': return `the battery is below ${n}%`;
    default: return info.label;
  }
}

/** The reaction as one sentence. */
export function sentence(r: Reaction): string {
  const when = r.when === 'often' ? `About ${Math.round(r.amount ?? 6)} times a minute`
    : r.when === 'random' ? 'Now and then'
    : `When ${whenText(r.when, r.amount)}`;
  const only = r.while ? ` while ${whenText(r.while, r.whileAmount)}` : '';
  const action = REACTION_ACTIONS.find((a) => a.id === r.do);
  const place = action?.place ? ` ${whereText(r)}` : '';
  return `${when}${only}, ${action?.label ?? r.do}${place}.`;
}

export interface Starter {
  name: string;
  reactions: Array<Partial<Reaction>>;
}

export const STARTERS: readonly Starter[] = [
  { name: 'Burning clash', reactions: [
    { when: 'clash', do: 'color', color: rgb(255, 60, 0), place: 'new', size: 35, holdMs: 200, fadeMs: 2500 },
    { when: 'hardClash', amount: 35, do: 'sparks', color: rgb(255, 220, 120), place: 'all', holdMs: 300, fadeMs: 600 },
  ] },
  { name: 'Swing charge', reactions: [{ when: 'swing', amount: 450, gradual: true, do: 'fill', color: rgb(255, 255, 255), strength: 80, holdMs: 100, fadeMs: 1500 }] },
  { name: 'Third strike', reactions: [{ when: 'clashes', amount: 3, do: 'wave', color: rgb(255, 255, 255), place: 'spot', at: 0, size: 40, holdMs: 500, fadeMs: 700 }] },
  { name: 'Dark side below', reactions: [{ when: 'down', gradual: true, do: 'color', color: rgb(255, 0, 0), place: 'all', holdMs: 0, fadeMs: 500 }] },
  { name: 'Aimed at the sky', reactions: [{ when: 'up', do: 'crackle', color: rgb(200, 220, 255), place: 'spot', at: 100, size: 80, holdMs: 200, fadeMs: 800 }] },
  { name: 'Meditation', reactions: [{ when: 'still', amount: 4, do: 'style', style: 'aurora', color: rgb(0, 200, 255), place: 'all', holdMs: 0, fadeMs: 1500 }] },
  { name: 'Lock and overload', reactions: [{ when: 'lockup', do: 'crackle', color: rgb(255, 255, 255), place: 'all', holdMs: 0, fadeMs: 1200 }] },
  { name: 'Hard hits crack it', reactions: [{ when: 'hardClash', amount: 40, do: 'crack', color: rgb(255, 255, 255), place: 'new', size: 80, holdMs: 0, fadeMs: 4000 }] },
  { name: 'Frozen while still', reactions: [{ when: 'still', amount: 3, do: 'freeze', color: rgb(170, 230, 255), place: 'spot', at: 50, size: 90, holdMs: 0, fadeMs: 4000 }] },
  { name: 'Unstable', reactions: [{ when: 'random', amount: 70, do: 'sparks', color: rgb(255, 255, 255), place: 'new', size: 50, holdMs: 60, fadeMs: 250 }] },
  { name: 'Low battery warning', reactions: [{ when: 'battery', amount: 20, do: 'color', color: rgb(255, 0, 0), place: 'spot', at: 0, size: 25, holdMs: 0, fadeMs: 500 }] },
];

// ─── Trying one ───

export interface Motion { swing: number; angle: number; twist: number; battery: number }

export type Tryout =
  | { effect: string; holdMs?: number }
  | { motion: Partial<Motion>; ms: number }
  | { note: string };

/** How to set off a trigger in the preview. */
export function tryout(when: Reaction['when'], amount?: number): Tryout {
  switch (when) {
    case 'clash': case 'hardClash': case 'clashes': return { effect: 'clash' };
    case 'blast': case 'stab': case 'force': return { effect: when };
    case 'lockup': case 'drag': case 'melt': case 'lightning': return { effect: when, holdMs: 1500 };
    case 'swing': return { motion: { swing: 100 }, ms: 700 };
    case 'up': return { motion: { angle: 100 }, ms: 2000 };
    case 'down': return { motion: { angle: 0 }, ms: 2000 };
    case 'level': return { motion: { angle: 50 }, ms: 2000 };
    case 'twist': return { motion: { twist: 100 }, ms: 2000 };
    case 'battery': return { motion: { battery: 1 }, ms: 2500 };
    case 'still': return { motion: { swing: 0 }, ms: (amount ?? 3) * 1000 + 2000 };
    case 'ignite': return { note: 'Turn the blade off and on to see it.' };
    case 'on': return { note: 'Turn the blade off and on, then wait.' };
    case 'loud': return { note: 'Turn the sound on and swing to see it.' };
    default: return { note: 'It happens by itself. Watch the blade.' };
  }
}
