import Link from 'next/link';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { ScrollReveal } from '@/components/marketing/ScrollReveal';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'FAQ',
  description:
    'Questions and answers about KyberStation: what it is, which sabers it works with, sharing designs, sound fonts, getting a saber back, and working offline.',
  path: '/faq',
});

interface FAQEntry {
  /** Stable slug for deep-linking (e.g. "what-is-kyberstation"). */
  slug: string;
  question: string;
  /** Body content, JSX so we can include links and inline code. */
  answer: React.ReactNode;
}

const FLASH_GUIDE_URL =
  'https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md';
const ISSUES_URL = 'https://github.com/kenkoller/KyberStation/issues';

const FAQ: FAQEntry[] = [
  {
    slug: 'what-is-kyberstation',
    question: 'What is KyberStation?',
    answer: (
      <>
        <p>
          KyberStation is a visual editor for designing lightsaber blade
          styles. You arrange colors, ignition animations, and combat
          effects in the browser, preview them on a real-time
          simulator, and export ProffieOS-compatible C++ code that
          drops into your Proffieboard config.
        </p>
        <p>
          Think of it as a music studio for sabers. Designing works fully
          in the browser. To put a design on your saber, some sabers only
          need a file on the SD card. Others need new firmware, which you
          build and install with <code>arduino-cli</code> and{' '}
          <code>dfu-util</code>.
        </p>
      </>
    ),
  },
  {
    slug: 'do-i-need-to-install',
    question: 'Do I need to install anything?',
    answer: (
      <>
        <p>
          To <em>design</em>: no. KyberStation runs in the browser. We
          test it in Chrome and Brave.
        </p>
        <p>
          To put your own firmware on a saber: yes. You&apos;ll need{' '}
          <code>arduino-cli</code>, the Proffieboard board manager, and
          <code> dfu-util</code>. Full setup is documented in the{' '}
          <a
            href={FLASH_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
          >
            Flash Guide
          </a>
          .
        </p>
      </>
    ),
  },
  {
    slug: 'what-is-a-proffieboard',
    question: "What's a Proffieboard? Do I need one?",
    answer: (
      <>
        <p>
          The{' '}
          <a
            href="https://fredrik.hubbe.net/lightsaber/v6/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
          >
            Proffieboard
          </a>{' '}
          is a hobbyist-favorite STM32-based saber controller designed
          by Fredrik Hübinette. It runs ProffieOS, the open-source
          firmware that interprets the C++ blade-style templates
          KyberStation generates.
        </p>
        <p>
          You don&apos;t need one to use the editor: designing, the
          preview and the exports all work without a saber. But the
          config.h only runs on a Proffieboard (V2 or V3). KyberStation is
          not part of the Proffieboard project; it writes code for it.
        </p>
      </>
    ),
  },
  {
    slug: 'install-from-the-browser',
    question: 'Can I install from the browser?',
    answer: (
      <>
        <p>
          Yes, in Chrome or Edge on a computer. It worked on one of our
          sabers, an 89sabers V3.9, in April 2026. We have improved it since,
          and haven&apos;t tried the new version on a saber yet.
        </p>
        <p>
          The way we use ourselves is <code>dfu-util</code>. It has worked on
          both of our sabers, that V3.9 and a V3.9-BT. The{' '}
          <a
            href={FLASH_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
          >
            Flash Guide
          </a>{' '}
          shows every step. Whichever you choose, make a backup first: it is
          the sure way back to what your saber came with.
        </p>
      </>
    ),
  },
  {
    slug: 'dfu-mode',
    question: 'Do I need to put my saber in DFU mode?',
    answer: (
      <>
        <p>
          Not for blades you copy to the SD card. You only need it to install
          new firmware. DFU mode is the state in which the board waits for
          new software.
        </p>
        <p>
          A saber that works can usually be switched over from the computer:
          KyberStation, Arduino or a typed command can do it. The two small
          buttons on the board are for when it doesn&apos;t answer.{' '}
          <Link
            href="/docs/update-mode"
            className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
          >
            Update mode, step by step
          </Link>{' '}
          shows which ones to press.
        </p>
      </>
    ),
  },
  {
    slug: 'safari-ios',
    question: 'Can I use this on iOS or Safari?',
    answer: (
      <>
        <p>
          Probably. When we tried Safari on a Mac in April 2026 everything
          worked, and the blade looked a little different. Much has changed
          since, and we mostly test in Chrome and Brave. We haven&apos;t
          checked an iPhone or iPad. If something looks wrong there, please
          tell us.
        </p>
        <p>
          Phones and tablets get a smaller editor to design, save and
          share blades. Copying to an SD card or installing from the
          browser needs Chrome or Edge on a computer.
        </p>
      </>
    ),
  },
  {
    slug: 'affiliated',
    question:
      'Is this affiliated with ProffieOS, Disney, or saber vendors?',
    answer: (
      <>
        <p>
          No. KyberStation is a fan-made hobby project, unaffiliated
          with Lucasfilm Ltd., The Walt Disney Company, the ProffieOS
          project, the Proffieboard project, or any saber vendor.
        </p>
        <p>
          KyberStation source is MIT-licensed. ProffieOS is a separate
          project under the GPL-3.0, and so is firmware you build with it.
          &ldquo;Lightsaber&rdquo; is a registered trademark of Lucasfilm Ltd.
        </p>
      </>
    ),
  },
  {
    slug: 'where-does-data-live',
    question: 'Where does my data live?',
    answer: (
      <>
        <p>
          In your browser. KyberStation has no backend, no login, and
          no analytics. Your blades, sabers and settings are kept by
          the browser on this device, so clearing the site data deletes
          them. Sound fonts you import stay on your machine.
        </p>
        <p>
          The only network calls the app makes are static asset loads
          (fonts, scripts, images). Your saber designs are never
          transmitted anywhere unless you explicitly export them or
          share a Kyber Code URL.
        </p>
      </>
    ),
  },
  {
    slug: 'share-design',
    question: 'Can I share my saber design?',
    answer: (
      <>
        <p>
          Yes. Every design fits in a <em>Kyber Code</em>, a piece of text
          at the end of a link. Press Share at the top of the editor
          and the link is on your clipboard. Whoever opens it sees your
          exact design.
        </p>
        <p>
          Most codes are a few hundred characters long. Nothing is
          uploaded: the design itself is in the link.
        </p>
      </>
    ),
  },
  {
    slug: 'sound-fonts',
    question: 'What sound fonts are supported?',
    answer: (
      <>
        <p>
          KyberStation auto-detects the standard Proffie and CFX font
          folder layouts. In the Advanced editor, open Audio and choose
          the folder with your fonts. It recognizes hums,
          swings, clashes, blasts, lockups and the other usual sounds by
          their file names.
        </p>
        <p>
          The SmoothSwing engine simulates V1 + V2 hum/swing crossfades
          in the browser so you can preview pairs before flashing.
          Brave users may need to enable the{' '}
          <code>file-system-access-api</code> flag at{' '}
          <code>brave://flags/</code> the first time.
        </p>
      </>
    ),
  },
  {
    slug: 'bricked-saber',
    question: 'I bricked my saber, what now?',
    answer: (
      <>
        <p>
          If you took the firmware backup step recommended in the{' '}
          <a
            href={FLASH_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
          >
            Flash Guide
          </a>
          , you can put it back. The guide&apos;s recovery section has
          the exact commands.
        </p>
        <p>
          If you didn&apos;t back up first: the recovery path depends
          on your board. If the computer still finds it in DFU mode, you
          can put new software on it. Ask the shop for the software or
          the <code>config.h</code> your saber came with.
        </p>
      </>
    ),
  },
  {
    slug: 'offline',
    question: 'Can I run this offline?',
    answer: (
      <>
        <p>
          Not from a cold start: opening KyberStation needs a connection.
          Once the editor has loaded, designing, previewing and generating
          code all happen on your device. If the connection drops, what is
          already open keeps working. A part you haven&apos;t opened yet
          may ask you to try again.
        </p>
      </>
    ),
  },
  {
    slug: 'report-bug',
    question: 'How do I report a bug or request a feature?',
    answer: (
      <>
        <p>
          Open an issue on{' '}
          <a
            href={ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
          >
            GitHub
          </a>
          . Bug reports, feature requests, and preset requests all use
          dedicated templates.
        </p>
        <p>
          Outside pull requests aren&apos;t accepted yet. Issues and
          feedback are very welcome.
        </p>
      </>
    ),
  },
  {
    slug: 'is-it-free',
    question: 'Is KyberStation free?',
    answer: (
      <>
        <p>
          Yes. MIT-licensed source, no ads, no paywalls, no telemetry,
          no &ldquo;pro tier.&rdquo; Use it, fork it, mod it. Firmware
          you build with ProffieOS falls under its license, the GPL-3.0.
        </p>
      </>
    ),
  },
];

export default function FAQPage() {
  return (
    <main id="main-content" className="min-h-screen flex flex-col">
      <MarketingHeader active="faq" />

      <section
        className="relative border-b border-border-subtle py-16 md:py-20"
        aria-labelledby="faq-page-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8 text-center">
          <ScrollReveal>
            <div
              className="font-mono text-xs tracking-widest mb-4 tabular-nums"
              style={{ color: 'rgb(var(--accent))' }}
            >
              FREQUENTLY / ASKED
            </div>
            <h1
              className="font-cinematic text-3xl md:text-5xl tracking-[0.08em] font-semibold uppercase text-text-primary mb-5"
              id="faq-page-heading"
            >
              FAQ
            </h1>
            <p className="font-sans text-[15px] md:text-base leading-relaxed text-text-secondary max-w-2xl mx-auto">
              Common questions about what this is, which sabers it works
              with, sharing, and getting a saber back. Click a question to
              open it.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="flex-1 py-12 md:py-16">
        <div className="max-w-3xl mx-auto px-6 md:px-8 space-y-3">
          {FAQ.map((entry) => (
            <details
              key={entry.slug}
              id={entry.slug}
              className="group border bg-bg-deep/40 transition-colors scroll-mt-24"
              style={{
                borderColor: 'rgb(var(--border-subtle))',
                borderRadius: 'var(--r-chrome, 2px)',
              }}
            >
              <summary
                className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-sans text-[15px] md:text-base text-text-primary tracking-[0.02em] hover:text-accent transition-colors"
                aria-label={entry.question}
              >
                <span className="flex-1">{entry.question}</span>
                <span
                  aria-hidden="true"
                  className="font-mono text-lg leading-none shrink-0 text-text-muted group-open:rotate-45 transition-transform"
                >
                  +
                </span>
              </summary>
              <div className="px-5 pb-5 pt-1 space-y-3 font-sans text-[14px] leading-relaxed text-text-secondary">
                {entry.answer}
                <a
                  href={`#${entry.slug}`}
                  className="inline-flex min-h-6 items-center font-mono text-ui-xs tracking-widest text-text-muted hover:text-accent transition-colors mt-2"
                >
                  # PERMALINK
                </a>
              </div>
            </details>
          ))}

          <p className="font-sans text-[13px] text-text-muted text-center pt-8">
            Don&apos;t see your question?{' '}
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
            >
              Open an issue on GitHub
            </a>{' '}
            or go straight to the{' '}
            <Link
              href="/editor"
              className="underline decoration-dotted underline-offset-2 hover:text-accent transition-colors"
            >
              editor
            </Link>{' '}
            and try it.
          </p>
        </div>
      </section>

      <MarketingFooter />
    </main>
  );
}
