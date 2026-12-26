import Link from 'next/link';
import type { ReactNode } from 'react';
import { guideHref } from '@/components/guides/guides';
import { LandingButtons } from './LandingButtons';

const ISSUES_URL = 'https://github.com/kenkoller/KyberStation/issues';
const LINK = 'text-accent underline underline-offset-4 transition-colors hover:text-text-primary';

/** What arrives on which saber, and whether anybody has seen it work. The editor says the same for each design. */
const SABERS: ReadonlyArray<{ saber: string; gets: string; tried: string; yes?: boolean }> = [
  {
    saber: '89sabers V3.9-BT',
    gets: 'Your whole design, over the USB cable, straight from this site. Or simpler blades on the SD card.',
    tried: 'Both work on ours',
    yes: true,
  },
  {
    saber: '89sabers V3.9',
    gets: 'Your whole design, over the USB cable.',
    tried: 'The software works on ours. Putting it on from this site is not tried on it yet',
    yes: true,
  },
  {
    saber: 'Other sabers with a Proffieboard',
    gets: 'Your whole design, over the USB cable. If a shop built it, you also need the settings file (config.h) from that shop. For the older V2 you build the software yourself.',
    tried: 'Not tried yet',
  },
  {
    saber: 'Xenopixel V3',
    gets: 'Files for the SD card, with the closest looks and ignitions it has. Clash, lockup and blast colors stay as they are on your saber.',
    tried: 'Not tried yet',
  },
  {
    saber: 'CFX and Golden Harvest',
    gets: 'Your colors and timings as notes, to enter in the app that came with the saber.',
    tried: 'Nothing we write goes on them',
  },
];

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-xl font-semibold text-text-primary">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-text-secondary">{children}</div>
    </div>
  );
}

/** What a newcomer should know before starting: what reaches the saber, who makes this, and who made it possible. */
export function LandingGoodToKnow() {
  return (
    <section className="border-t border-border-subtle py-14 md:py-20" aria-labelledby="sabers-heading">
      <div className="mx-auto max-w-6xl px-6 md:px-8">
        <h2 id="sabers-heading" className="text-2xl font-semibold text-text-primary md:text-3xl">
          What reaches your saber
        </h2>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-text-secondary">
          We have two sabers to try things on, so much of this list is still waiting for its first try. The newest
          features, such as layers, reactions, phases and live sliders, haven’t been on a saber yet either.
        </p>

        <table className="mt-6 block w-full text-left text-[15px] leading-relaxed text-text-secondary md:table">
          <thead className="hidden border-b border-border-light text-text-primary md:table-header-group">
            <tr>
              <th scope="col" className="w-[24%] py-2 pr-8 font-semibold">Your saber</th>
              <th scope="col" className="py-2 pr-8 font-semibold">What it gets</th>
              <th scope="col" className="w-[26%] py-2 font-semibold">Tried on a real one?</th>
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {SABERS.map(({ saber, gets, tried, yes }) => (
              <tr key={saber} className="block border-b border-border-subtle py-3 md:table-row md:py-0">
                <th scope="row" className="block font-semibold text-text-primary md:table-cell md:py-3 md:pr-8 md:align-top">{saber}</th>
                <td className="block md:table-cell md:py-3 md:pr-8 md:align-top">{gets}</td>
                <td className={`block md:table-cell md:py-3 md:align-top ${yes ? 'text-text-primary' : ''}`}>
                  {yes && <span aria-hidden="true" className="mr-1.5" style={{ color: 'rgb(var(--status-ok))' }}>✓</span>}
                  {tried}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-5 max-w-3xl text-[15px] leading-relaxed text-text-secondary">
          Putting a design on a saber needs Chrome or Edge on a computer. Before new software goes on, KyberStation keeps
          a copy of the old, which is your way back.{' '}
          <Link href={guideHref('on-your-saber')} className={LINK}>
            How it works, step by step
          </Link>
        </p>

        <div className="mt-14 grid gap-x-16 gap-y-10 md:mt-20 md:grid-cols-2">
          <Block title="A hobby project">
            <p>
              KyberStation is one developer’s first public programming project. It is free, needs no account, and keeps
              your designs in your browser. It has rough edges too. If something is odd or you have an idea,{' '}
              <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
                tell us on GitHub
              </a>
              .
            </p>
          </Block>
          <Block title="Made possible by">
            <p>
              Fredrik Hübinette, who makes ProffieOS and the Proffieboard. Fett263, whose style library and button layout
              shaped the code KyberStation writes. The Crucible forum, and everybody who builds sabers, records sound
              fonts and answers questions.{' '}
              <Link href="/community" className={LINK}>
                More about them
              </Link>
            </p>
          </Block>
        </div>

        {/* Phones have Editor in the bar at the bottom all the time. */}
        <div className="mt-20 phone:hidden">
          <LandingButtons />
        </div>
      </div>
    </section>
  );
}
