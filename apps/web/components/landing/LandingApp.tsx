import Link from 'next/link';
import { withBasePath } from '@/lib/basePath';
import { COUNTS } from '@/lib/marketing/counts';

const STEPS: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: 'Pick a look',
    text: 'Blades you know from the films, and many of our own that react when you tilt, swing or hit the saber.',
  },
  {
    title: 'Make it yours',
    text: 'Change the color, how it turns on, and what a hit does. Swing it on screen: the preview runs the code your saber gets. It comes close, though a screen never looks quite like a real blade.',
  },
  {
    title: 'Put it on your saber',
    text: 'Say which saber you have. KyberStation shows the way that fits it, and tells you what won’t make it there.',
  },
];

/** The app itself, and the way through it. */
export function LandingApp() {
  return (
    <section className="mx-auto max-w-6xl px-6 pb-14 pt-10 md:px-8 md:pb-20 md:pt-14" aria-labelledby="landing-app-heading">
      <h2 id="landing-app-heading" className="text-balance text-2xl font-semibold text-text-primary md:text-3xl">
        Three steps from an idea to your saber
      </h2>

      {/* Taken by scripts/guide-pictures.mjs, so they can follow the app. */}
      <picture>
        <source media="(max-width: 599px)" srcSet={withBasePath('/guides/landing/app-phone.webp')} width={780} height={1400} />
        {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image server */}
        <img
          src={withBasePath('/guides/landing/app.webp')}
          alt="The editor with the Battle Scars blade: purple, with glowing orange marks where it was hit. Below it are buttons to swing, tilt and hit it, and ready-made looks to pick from."
          width={2400}
          height={1400}
          className="mt-6 h-auto w-full rounded border border-border-light md:mt-8"
        />
      </picture>

      <ol className="mt-8 grid gap-x-12 gap-y-6 md:mt-10 md:grid-cols-3">
        {STEPS.map(({ title, text }, i) => (
          <li key={title}>
            <h3 className="text-lg font-semibold text-text-primary">
              <span className="mr-2 text-accent">{i + 1}</span>
              {title}
            </h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-text-secondary">{text}</p>
          </li>
        ))}
      </ol>

      <p className="mt-8 max-w-3xl text-[15px] leading-relaxed text-text-secondary">
        Want more control? One press opens Advanced, with {COUNTS.styles} blade styles, {COUNTS.ignitions} ignitions,
        layers, your own reactions and the code itself.{' '}
        <Link href="/features" className="text-accent underline underline-offset-4 hover:text-text-primary">
          See everything it can do
        </Link>
      </p>
    </section>
  );
}
