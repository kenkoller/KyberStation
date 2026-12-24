import Link from 'next/link';
import { FilmSaber, OwnSaber } from './LandingBladeHero';
import { HERO_BOTTOM, HERO_TOP } from './landingBlades';

const SECOND_CTA =
  'btn-hum inline-flex flex-1 items-center justify-center rounded-[2px] border border-border-light px-3 py-3 text-center font-cinematic text-xs tracking-[0.12em] uppercase text-text-secondary transition-colors hover:bg-bg-surface hover:text-text-primary sm:text-sm sm:tracking-[0.22em] lg:min-w-[220px] lg:flex-none lg:px-8';

/**
 * Kept short on purpose: the moving cards below it are the best answer to
 * "what is this", so they have to be in sight before anyone scrolls.
 */
export function LandingHero() {
  return (
    <section className="relative flex flex-col items-center gap-4 overflow-x-clip pt-9 lg:gap-6 lg:pt-10">
      <div
        className="absolute inset-0 particle-drift pointer-events-none"
        aria-hidden="true"
      />

      <FilmSaber blades={HERO_TOP} />

      <div className="relative z-10 w-full text-center px-6">
        <h1 className="font-cinematic text-[clamp(1.75rem,7vw,4.5rem)] font-bold tracking-[0.04em] sm:tracking-[0.12em] md:tracking-[0.16em] text-text-primary mb-2.5 leading-none">
          KYBERSTATION
        </h1>
        <div
          className="dot-matrix mb-3"
          aria-label="Universal Saber Style Engine"
          style={{ fontSize: 'clamp(12px, 1.2vw, 15px)' }}
        >
          UNIVERSAL · SABER · STYLE · ENGINE
        </div>
        <p className="mx-auto mb-4 max-w-sm text-balance text-[15px] text-text-secondary sm:max-w-none sm:text-base">
          Design a lightsaber blade, watch it move, and put it on your own saber. Free, in your browser.
        </p>

        <div className="mx-auto flex max-w-2xl flex-col justify-center gap-3 lg:max-w-none lg:flex-row lg:gap-5">
          <Link
            href="/editor"
            aria-label="Open KyberStation editor"
            className="btn-hum group inline-flex items-center justify-center px-8 py-3 rounded-[2px] font-cinematic text-sm tracking-[0.22em] uppercase transition-colors lg:min-w-[220px]"
            style={{
              background: 'rgb(var(--accent) / 0.10)',
              border: '1px solid rgb(var(--accent) / 0.45)',
              color: 'rgb(var(--accent))',
            }}
          >
            Open Editor
          </Link>
          <div className="flex gap-3 lg:gap-5">
            <Link href="/editor?wizard=1" aria-label="Launch the Saber Wizard onboarding" className={SECOND_CTA}>
              Launch Wizard
            </Link>
            <Link href="/gallery" aria-label="Browse the preset gallery" className={SECOND_CTA}>
              Browse Gallery
            </Link>
          </div>
        </div>
      </div>

      <OwnSaber blades={HERO_BOTTOM} />
    </section>
  );
}
