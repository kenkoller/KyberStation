import type { ReactNode } from 'react';
import { FeatureIcon, type FeatureIconName } from '@/components/marketing/FeatureIcon';

const REPO_ISSUES_URL = 'https://github.com/kenkoller/KyberStation/issues';
const FLASH_GUIDE_URL =
  'https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md';

function Card({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <article
      className={`border border-border-subtle bg-bg-deep/40 px-6 pb-7 pt-6 font-sans text-[14px] leading-relaxed text-text-secondary ${className}`}
      style={{ borderRadius: 'var(--r-chrome, 2px)' }}
    >
      <h3 className="mb-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-text-primary">{title}</h3>
      {children}
    </article>
  );
}

function Point({ icon, title, children }: { icon: FeatureIconName; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <FeatureIcon name={icon} className="mt-0.5 h-5 w-5 text-accent" />
      <span>
        <strong className="font-semibold text-text-primary">{title}</strong> {children}
      </span>
    </li>
  );
}

/** What a newcomer should know: who makes this, how it gets on a saber, and what arrives there. */
export function LandingBetaNotice() {
  return (
    <section
      className="relative border-t border-border-subtle py-16 md:py-20"
      aria-labelledby="beta-heading"
    >
      <div className="mx-auto max-w-5xl px-6 md:px-8">
        <header className="mb-10 text-center md:mb-12">
          <div className="mb-4 font-mono text-xs tracking-widest text-accent">BETA</div>
          <h2
            id="beta-heading"
            className="font-sans text-2xl font-semibold uppercase tracking-[0.08em] text-text-primary md:text-3xl"
          >
            Notes for first-time users
          </h2>
        </header>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
          <Card title="A hobby project">
            <p className="mb-4">
              KyberStation is the first public programming project from one
              developer in the saber community. It has rough edges, and it
              keeps getting better.
            </p>
            <p>
              Found something odd, or have an idea? Tell us on{' '}
              <a
                href={REPO_ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline decoration-dotted underline-offset-2 transition-colors hover:text-text-primary"
              >
                GitHub
              </a>
              . Code from others isn&apos;t accepted yet. That may change
              later.
            </p>
          </Card>

          <Card title="Installing on your saber">
            <ul className="space-y-3">
              <Point icon="backup" title="Make a backup first.">
                It is the sure way back to what your saber came with. The
                guide shows how.
              </Point>
              <Point icon="install" title="Then use dfu-util.">
                It has worked on both of our sabers, an 89sabers V3.9 and a
                V3.9-BT.
              </Point>
              <Point icon="browser" title="Or install from the browser.">
                It worked on one of our sabers in April 2026. We have improved
                it since, and haven&apos;t tried the new version on a saber yet.
              </Point>
            </ul>
            <a
              href={FLASH_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-6 items-center text-accent underline underline-offset-4 transition-colors hover:text-text-primary"
            >
              Read the install guide
            </a>
          </Card>
        </div>

        {/* The editor says the same per design; here people read it before they start. */}
        <Card title="What reaches your saber" className="mt-5 md:mt-6">
          <p className="mb-4">
            The preview can show more than some sabers can do. Before you
            export, the editor tells you what your saber will get and what
            it won&apos;t. The short version:
          </p>
          <ul className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <Point icon="check" title="Your own firmware on a Proffieboard:">
              almost everything arrives. Every style exports, a few as close
              matches. Tried on the 89sabers V3.9 and V3.9-BT, one board of
              each, and not on other boards yet. The newest features, such as
              layers, reactions, phases and routing, haven&apos;t been tried on
              a saber yet.
            </Point>
            <Point icon="check" title="Presets on the SD card:">
              no new firmware needed. Names, fonts, tracks and order always
              arrive. Colors and timing do too, for the simpler styles; how a
              blade moves and reacts is left out. Tried on the 89sabers
              V3.9-BT. Sabers from other makers may work the same way.
            </Point>
            <Point icon="untested" title="Xenopixel V3:">
              files for the SD card, with the closest of its 8 light effects
              and 12 ignition styles. Clash, lockup and blast colors stay as
              they are on your saber. We haven&apos;t tried the files on a real
              one.
            </Point>
            <Point icon="note" title="CFX and Golden Harvest:">
              notes only. Nothing we write goes on these boards. Use the ZIP as
              a guide while you set the saber up in its own app.
            </Point>
          </ul>
        </Card>
      </div>
    </section>
  );
}
