'use client';

import { useState } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { smallSaber } from '@/lib/blade/smallSaber';
import { ignitionName, styleName } from '@/lib/designNames';
import { changeALittle, keepParts, PARTS, randomDesigns, surpriseMe, takeDesign, THEMES, type Part, type ThemeId } from '@/lib/surprise';
import { useBladeStore } from '@/stores/bladeStore';

const heading = 'text-ui-xs font-semibold text-text-muted';
const button = 'min-h-[32px] rounded-interactive border px-3 text-ui-sm phone:min-h-11 transition-colors';
const plain = 'border-border-subtle text-text-secondary hover:border-border-light hover:text-text-primary';
const chosen = 'border-accent-border bg-accent-dim text-accent';

/** Everything about Surprise Me: what to pick from, what to keep, small changes, and six at once. */
export function Randomizer() {
  const code = useBladeStore((s) => Boolean(s.config.importedRawCode));
  const [theme, setTheme] = useState<ThemeId>('random');
  const [keep, setKeep] = useState<ReadonlySet<Part>>(new Set());
  const [six, setSix] = useState<BladeConfig[]>([]);

  const toggle = (part: Part) => {
    const next = new Set(keep);
    if (!next.delete(part)) next.add(part);
    setKeep(next);
  };
  const makeSix = () => {
    const { config } = useBladeStore.getState();
    setSix(randomDesigns(6, theme).map((design) => keepParts(design, config, keep)));
  };

  return (
    <div className="space-y-4" data-help="randomizer">
      <div className="flex flex-wrap gap-2">
        <button type="button" data-help="surprise" onClick={() => surpriseMe(theme, keep)} className={`${button} flex-1 border-accent-border bg-accent-dim font-medium text-accent hover:border-accent`}>
          Surprise Me
        </button>
        <button type="button" data-help="random-small" disabled={code} onClick={() => changeALittle(keep)}
          title={code ? 'This blade is written in code, so there is nothing to change a little' : 'Changes two to four things a little'}
          className={`${button} ${plain} disabled:cursor-not-allowed disabled:opacity-40`}>
          Change it a little
        </button>
        <button type="button" data-help="random-six" onClick={makeSix} className={`${button} ${plain}`}>
          {six.length > 0 ? 'Six others' : 'Show six'}
        </button>
      </div>

      {six.length > 0 && (
        <ul aria-label="Six random blades" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {six.map((design, i) => (
            <li key={`${design.name}-${i}`}>
              <button type="button" title={`${styleName(design.style)}, ${ignitionName(design.ignition)}`} onClick={() => takeDesign(design)}
                className={`flex w-full flex-col items-center gap-1 overflow-hidden rounded-interactive border p-2 ${plain}`}>
                <MiniSaber config={design} hiltId="graflex" orientation="horizontal" {...smallSaber(112)} controlledIgnited animated={false} ariaLabel="" />
                <span className="w-full truncate text-center text-ui-xs">{design.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <section aria-label="Colors and styles from" data-help="random-theme" className="space-y-1.5">
        <h3 className={heading}>Colors and styles from</h3>
        <ThemeChips theme={theme} onPick={setTheme} />
      </section>

      <section aria-label="Keep as it is" data-help="random-keep" className="space-y-1.5">
        <h3 className={heading}>Keep as it is</h3>
        <div className="flex flex-wrap gap-1.5">
          {PARTS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={keep.has(id)} onClick={() => toggle(id)} className={`${button} ${keep.has(id) ? chosen : plain}`}>
              {keep.has(id) && <span aria-hidden="true">✓ </span>}
              {label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ThemeChips({ theme, onPick }: { theme: ThemeId; onPick: (theme: ThemeId) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Theme">
      {(Object.keys(THEMES) as ThemeId[]).map((id) => (
        <button key={id} type="button" aria-pressed={theme === id} onClick={() => onPick(id)} className={`${button} ${theme === id ? chosen : plain}`}>
          {THEMES[id].label}
        </button>
      ))}
    </div>
  );
}
