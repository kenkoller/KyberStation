'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { BladeCanvas } from '@/components/editor/BladeCanvas';
import type { LandingBlade } from '@/components/landing/landingBlades';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { HomeLink } from '@/components/shared/HomeLink';
import { PlayAllButton } from '@/components/shared/PlayAllButton';
import { useAudioEngine } from '@/hooks/useAudioEngine';
import { useAudioSync } from '@/hooks/useAudioSync';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { usePlayAllStore } from '@/hooks/usePlayAll';
import { useThemeApplier } from '@/hooks/useThemeApplier';
import { playIgnition } from '@/lib/audioEngineSingleton';
import { onThisSaber } from '@/lib/onThisSaber';
import { useBladeStore } from '@/stores/bladeStore';

/** Pixels a finger moves before it counts as a swipe. */
const SWIPE = 60;

const OUTLINED = 'inline-flex items-center justify-center rounded-interactive border border-border-light text-text-primary transition-colors hover:bg-bg-surface';

/** One saber as large as the screen, to show around. A phone sees nothing else; larger screens have it in a frame. */
export function PocketSaber({ blades }: { blades: readonly LandingBlade[] }) {
  const router = useRouter();
  const asked = useSearchParams().get('preset');
  const [index, setIndex] = useState(() => Math.max(0, blades.findIndex((b) => b.id === asked)));
  const blade = blades[index]!;
  const go = useCallback((by: number) => setIndex((i) => (i + by + blades.length) % blades.length), [blades.length]);

  const { engineRef, config, toggle, triggerEffect, releaseEffect } = useBladeEngine();
  const audio = useAudioEngine();
  useAudioSync(audio);
  useThemeApplier();
  const isOn = useBladeStore((s) => s.isOn);
  const playing = usePlayAllStore((s) => s.now?.label);

  // These blades are only borrowed: whoever goes to the editor finds their own design there.
  useEffect(() => {
    const { config, topology, isOn: wasOn } = useBladeStore.getState();
    return () => useBladeStore.setState({ config, topology, isOn: wasOn });
  }, []);

  // Every blade lights up as it comes. Off while they change, or the engine would first show how the last one goes out.
  const loaded = useRef<unknown>(null);
  const visits = useRef(0);
  useEffect(() => {
    const { setIsOn, loadPreset } = useBladeStore.getState();
    setIsOn(false);
    loadPreset(onThisSaber(blade.config));
    loaded.current = useBladeStore.getState().config;
  }, [blade]);
  useEffect(() => {
    if (config !== loaded.current) return;
    useBladeStore.getState().playTransition('ignition');
    // Browsers keep a page quiet until somebody presses something.
    if (visits.current++ > 0) playIgnition();
  }, [config]);

  // So the address can be sent to somebody.
  useEffect(() => router.replace(`/m?preset=${blade.id}`, { scroll: false }), [blade.id, router]);

  const turn = useCallback(() => {
    if (useBladeStore.getState().isOn) audio.playRetraction();
    else audio.playIgnition();
    toggle();
  }, [toggle, audio]);
  const trigger = useCallback((effect: string) => {
    triggerEffect(effect);
    audio.playEffect(effect);
  }, [triggerEffect, audio]);
  const release = useCallback((effect: string) => {
    releaseEffect(effect);
    audio.releaseEffect(effect);
  }, [releaseEffect, audio]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      // On a button or a link the space bar presses that.
      else if (e.key === ' ' && !(e.target as Element).closest?.('a, button')) turn();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, turn]);

  const touchX = useRef<number | null>(null);
  const onTouchEnd = (e: TouchEvent) => {
    const moved = touchX.current === null ? 0 : e.changedTouches[0]!.clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(moved) >= SWIPE) go(moved < 0 ? 1 : -1);
  };

  return (
    <div className="fixed inset-0 flex flex-col overflow-y-auto bg-bg-deep text-text-primary">
      <div className="phone:hidden">
        <MarketingHeader button={false} />
      </div>
      <main
        id="main-content"
        className="mx-auto my-4 flex min-h-[30rem] w-full max-w-[28rem] flex-1 select-none flex-col overflow-hidden rounded-panel border border-border-light phone:my-0 phone:min-h-0 phone:max-w-none phone:rounded-none phone:border-0"
        onTouchStart={(e) => { touchX.current = e.touches[0]!.clientX; }}
        onTouchEnd={onTouchEnd}
      >
        <HomeLink
          aria-label="KyberStation home"
          className="hidden min-h-11 shrink-0 items-center self-center px-4 font-cinematic text-ui-sm tracking-[0.16em] text-text-secondary phone:inline-flex"
        >
          KYBERSTATION
        </HomeLink>

        <div className="min-h-0 flex-1">
          <BladeCanvas engineRef={engineRef} vertical />
        </div>

        <div className="shrink-0 space-y-3 px-4 pb-2 pt-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => go(-1)} aria-label="Previous blade" className={`${OUTLINED} h-11 w-11 shrink-0`}>
              <Arrow d="M10 3 5 8l5 5" />
            </button>
            <div className="min-h-[3.25rem] min-w-0 flex-1 text-center phone:min-h-[4.25rem]" aria-live="polite">
              <h1 className="truncate text-lg font-semibold">{blade.name}</h1>
              <p className="text-balance text-ui-base leading-snug text-text-secondary">{playing ?? blade.about}</p>
            </div>
            <button type="button" onClick={() => go(1)} aria-label="Next blade" className={`${OUTLINED} h-11 w-11 shrink-0`}>
              <Arrow d="m6 3 5 5-5 5" />
            </button>
          </div>

          <div className="flex gap-3 text-base font-semibold">
            <button
              type="button"
              onClick={turn}
              className="min-h-12 flex-1 rounded-interactive bg-accent text-bg-deep transition-colors hover:bg-accent/90"
            >
              {isOn ? 'Turn off' : 'Turn on'}
            </button>
            <PlayAllButton
              engineRef={engineRef}
              toggle={turn}
              trigger={trigger}
              release={release}
              className={`${OUTLINED} min-h-12 flex-1`}
            />
          </div>

          <div className="flex min-h-11 items-center justify-between gap-4 text-ui-sm text-text-secondary">
            <p>
              {index + 1} of {blades.length}
              <span className="phone:hidden [@media(hover:none)]:hidden">. Arrow keys work too.</span>
            </p>
            <Link
              href={`/editor?preset=${blade.id}`}
              className="inline-flex min-h-11 shrink-0 items-center text-accent underline underline-offset-4 hover:text-text-primary"
            >
              Open in the editor
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function Arrow({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-[1.6]">
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
