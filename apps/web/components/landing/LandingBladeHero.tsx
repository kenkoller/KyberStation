'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { LandingBlade } from './landingBlades';

/**
 * The two sabers around the title. The upper one goes through blades from the
 * films. The lower one goes through our own, plays what each of them does and
 * names it.
 */

const HILT = 'graflex';
const FILM_MS = 4000;
/** Long enough to see a blade do its thing once. */
const OWN_MS = 8000;

function useTurns(count: number, ms: number): number {
  const [turn, setTurn] = useState(0);
  const still = useReducedMotion();
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setTurn((t) => (t + 1) % count), ms);
    return () => clearInterval(timer);
  }, [count, ms, still]);
  return turn;
}

/* A real Graflex is about a quarter as long as its blade. */
const SIZE = { bladeLength: 720, bladeThickness: 10, hiltLength: 180 } as const;

export function FilmSaber({ blades }: { blades: readonly LandingBlade[] }) {
  const blade = blades[useTurns(blades.length, FILM_MS)];
  return (
    <div className="relative pointer-events-none" role="img" aria-label="A lit saber going through blades from the films">
      <MiniSaber config={blade.config} hiltId={HILT} orientation="horizontal" {...SIZE} controlledIgnited />
    </div>
  );
}

export function OwnSaber({ blades }: { blades: readonly LandingBlade[] }) {
  const still = useReducedMotion();
  const blade = blades[useTurns(blades.length, OWN_MS)];
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative pointer-events-none" aria-hidden="true">
        {/* A new saber for each blade, so every one starts its move from rest. */}
        <div key={blade.id} className="motion-safe:animate-[kb-appear_600ms_ease-out]">
          <MiniSaber
            config={blade.config}
            hiltId={HILT}
            orientation="horizontal"
            hiltPosition="end"
            {...SIZE}
            controlledIgnited
            animated={!still}
            trick
            trickDelayMs={500}
          />
        </div>
      </div>
      {/* Always room for two lines on a phone, or the cards below would jump. */}
      <Link
        href={`/editor?preset=${blade.id}`}
        className="relative z-10 box-border min-h-12 max-w-[100vw] px-6 text-center text-[15px] sm:min-h-0 text-text-secondary hover:text-text-primary transition-colors"
      >
        <b className="font-semibold text-text-primary">{blade.name}.</b> {blade.about}.{' '}
        <span className="underline underline-offset-4" style={{ color: 'rgb(var(--accent))' }}>
          Try it
        </span>
      </Link>
    </div>
  );
}
