'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import { ThemeChips } from '@/components/editor/Randomizer';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { useSeen } from '@/hooks/useSeen';
import { smallSaber } from '@/lib/blade/smallSaber';
import { ignitionName, styleName } from '@/lib/designNames';
import { toCss } from '@/lib/ledColor';
import { openGalleryBlade } from '@/lib/openInEditor';
import { randomDesigns, type ThemeId } from '@/lib/surprise';
import { toast } from '@/lib/toastManager';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { FitNote } from './BladeFit';

const HOW_MANY = 8;

interface SurpriseShelfProps {
  activeKey: string | null;
  still: boolean;
  onActivate: (key: string) => void;
  onDeactivate: (key: string) => void;
}

/** Blades by chance, a new handful with every press. */
export function SurpriseShelf(props: SurpriseShelfProps): JSX.Element {
  const [theme, setTheme] = useState<ThemeId>('random');
  // Made after the page is there: the server would make other ones.
  const [blades, setBlades] = useState<{ round: number; designs: BladeConfig[] }>({ round: 0, designs: [] });
  const roll = (from: ThemeId) => setBlades(({ round }) => ({ round: round + 1, designs: randomDesigns(HOW_MANY, from) }));
  useEffect(() => roll('random'), []);

  return (
    <section aria-labelledby="gallery-surprise" className="pb-2 pt-4" data-testid="gallery-surprise">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-3">
        <h2 id="gallery-surprise" className="text-ui-xl font-semibold text-text-primary">Surprise Me</h2>
        <button
          type="button"
          onClick={() => roll(theme)}
          className="min-h-9 rounded border border-accent-border px-4 text-ui-sm font-medium text-accent transition-colors hover:border-accent phone:min-h-11"
        >
          New blades
        </button>
        <ThemeChips theme={theme} onPick={(id) => { setTheme(id); roll(id); }} />
        <p className="w-full text-ui-sm text-text-secondary">Made by chance, and gone with the next press. Save the ones you like, or open one and change it.</p>
      </div>
      <ul key={blades.round} aria-label="Random blades" className="flex min-h-[330px] gap-3 overflow-x-auto px-4 pb-2">
        {blades.designs.map((design, i) => <RandomCard key={i} design={design} name={`${blades.round}-${i}`} {...props} />)}
      </ul>
    </section>
  );
}

function RandomCard({ design, name, activeKey, still, onActivate, onDeactivate }: SurpriseShelfProps & { design: BladeConfig; name: string }): JSX.Element {
  const router = useRouter();
  const ref = useRef<HTMLLIElement>(null);
  const { inView, seen } = useSeen(ref);
  const [saved, setSaved] = useState(false);
  const key = `surprise:${name}`;
  const title = design.name ?? 'A blade';

  const open = () => {
    openGalleryBlade({ name: title, config: design });
    router.push('/editor');
  };
  const save = () => {
    useUserPresetStore.getState().savePreset(title, design, {
      onSaved: () => {
        setSaved(true);
        toast.success(`Saved "${title}" to My blades`);
      },
    });
  };

  return (
    <li
      ref={ref}
      onMouseEnter={() => onActivate(key)}
      onMouseLeave={() => onDeactivate(key)}
      className="relative flex w-[180px] shrink-0 flex-col overflow-hidden rounded-lg border border-border-subtle bg-bg-card/60 hover:border-accent-border"
    >
      <button
        type="button"
        onClick={open}
        onFocus={() => onActivate(key)}
        onBlur={() => onDeactivate(key)}
        aria-label={`Open ${title} in the editor`}
        style={{ background: `radial-gradient(ellipse 35% 70% at center, ${toCss(design.baseColor, 0.12)} 0%, transparent 65%)` }}
        className="flex flex-1 flex-col items-center px-3 pt-5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <span className="flex items-end" style={{ minHeight: 216 }}>
          {seen && <MiniSaber config={design} hiltId="graflex" {...smallSaber(216)} controlledIgnited animated={activeKey === key && inView && !still} trick fps={30} />}
        </span>
        <span className="mt-2 w-full text-ui-md font-semibold text-text-primary line-clamp-2">{title}</span>
        <span className="w-full text-ui-xs text-text-secondary line-clamp-2">{styleName(design.style)}, {ignitionName(design.ignition)}</span>
      </button>
      <OnSaberButton name={title} config={design} className="absolute left-1.5 top-1.5 z-20 phone:h-11 phone:w-11" />
      <div className="flex items-center justify-between gap-2 p-3">
        <FitNote config={design} />
        <button type="button" onClick={save} disabled={saved} aria-label={`Save ${title}`} className="ml-auto min-h-7 rounded px-1 text-ui-sm text-accent disabled:text-text-muted phone:min-h-11 phone:min-w-11">
          {saved ? 'Saved' : 'Save'}
        </button>
      </div>
    </li>
  );
}
