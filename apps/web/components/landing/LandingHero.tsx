import { MarketingMenu } from '@/components/marketing/MarketingHeader';
import { FilmSaber, OwnSaber } from './LandingBladeHero';
import { LandingButtons } from './LandingButtons';
import { HERO_BOTTOM, HERO_TOP } from './landingBlades';

/** Kept short on purpose: the app itself comes next, and should be in sight before anyone scrolls. */
export function LandingHero() {
  return (
    <section className="relative flex flex-col items-center gap-4 overflow-x-clip pt-9 sm:pt-4 lg:gap-6">
      <div
        className="absolute inset-0 particle-drift pointer-events-none"
        aria-hidden="true"
      />

      <MarketingMenu className="relative z-10" />

      <FilmSaber blades={HERO_TOP} />

      {/* Past the menu, for the link that skips it. */}
      <div id="main-content" className="relative z-10 w-full text-center px-6">
        <h1 className="font-cinematic text-[clamp(1.75rem,7vw,4.5rem)] font-bold tracking-[0.04em] sm:tracking-[0.12em] md:tracking-[0.16em] text-text-primary mb-4 leading-none">
          KYBERSTATION
        </h1>
        <p className="mx-auto mb-4 max-w-sm text-balance text-[15px] text-text-secondary sm:max-w-none sm:text-base">
          Design a lightsaber blade, watch it move, and put it on your own saber. Free, in your browser.
        </p>

        <LandingButtons />
      </div>

      <OwnSaber blades={HERO_BOTTOM} />
    </section>
  );
}
