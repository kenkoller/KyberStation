import Link from 'next/link';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { ScrollReveal } from '@/components/marketing/ScrollReveal';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Community',
  description:
    'How to help KyberStation: report bugs, ask for presets, share your sabers, and read the contribution policy of this first public hobby project.',
  path: '/community',
});

const ISSUES_URL = 'https://github.com/kenkoller/KyberStation/issues';
const BUG_URL = 'https://github.com/kenkoller/KyberStation/issues/new?template=bug_report.md';
const FEATURE_URL =
  'https://github.com/kenkoller/KyberStation/issues/new?template=feature_request.md';
const REPO_URL = 'https://github.com/kenkoller/KyberStation';

interface WayIn {
  index: string;
  title: string;
  description: string;
  bullets: string[];
}

const WAYS_IN: ReadonlyArray<WayIn> = [
  {
    index: 'W.01',
    title: 'Report a bug',
    description:
      'Does something look wrong? Does an export not compile, or flashing go wrong on your board? Open an issue with the bug template. The steps that lead to it help more than anything.',
    bullets: [
      'Use the bug-report template',
      'Name your browser, your computer and your board',
      'Add the share link of your design if you can',
    ],
  },
  {
    index: 'W.02',
    title: 'Request a feature or preset',
    description:
      'Missing a blade style from a film, show, or game? Wish something in the editor worked differently? Feature requests and preset requests both live in the same issue tracker.',
    bullets: [
      'Use the feature-request template',
      'Add a screenshot or concept art if you have it',
      'A rough design is fine, we can polish it together',
    ],
  },
  {
    index: 'W.03',
    title: 'Share your saber',
    description:
      'Every design fits in a link. Post it on Reddit or Discord or send it to a friend: they open it and see exactly what you made.',
    bullets: [
      'The link holds the whole design',
      'No server, no account, no telemetry',
      'Also a QR code on your share card',
    ],
  },
];

interface RoadmapItem {
  title: string;
  description: string;
}

const ROADMAP: ReadonlyArray<RoadmapItem> = [
  {
    title: 'Updates without a cable',
    description:
      'Send a design to a Proffieboard over Bluetooth, from Chrome or Edge on a computer or an Android phone. Apple does not allow this in browsers on the iPhone and iPad.',
  },
  {
    title: 'More ways to route',
    description:
      'Chains of sources, more wave shapes, conditions, chance, and saved snapshots of a whole set of connections.',
  },
];

interface Recognition {
  name: string;
  contribution: string;
  href?: string;
}

const RECOGNITIONS: ReadonlyArray<Recognition> = [
  {
    name: 'ProffieOS',
    contribution:
      'The firmware that runs these designs on a Proffieboard, created and maintained by Fredrik Hübinette. KyberStation writes code for it and follows its source. ProffieOS is GPL-3.0, and so is firmware you build with it.',
    href: 'https://github.com/profezzorn/ProffieOS',
  },
  {
    name: 'Proffieboard',
    contribution:
      'The hardware platform this whole ecosystem is built around. The community that documents, sells, solders, and troubleshoots these boards did the hard work of making Neopixel sabers a thing ordinary hobbyists can actually build.',
    href: 'https://fredrik.hubbe.net/lightsaber/v6/',
  },
  {
    name: 'Fett263 prop file',
    contribution:
      'The buttons and gestures many sabers use, and the ones KyberStation picks unless you choose others. The Fett263 style library shaped the code KyberStation writes. The list of button sets in the editor rests on work others did to make sabers easy to control.',
  },
  {
    name: 'The Neopixel saber community',
    contribution:
      'The Crucible forum, Reddit threads, YouTube tutorials, Discord help channels, posts going back years. This project sits on top of a mountain of shared knowledge. It is a fan-made tool, not a replacement for any of it.',
  },
  {
    name: 'Saber and sound font makers',
    contribution:
      'The people who build the sabers these designs run on, among them 89sabers, KR Sabers, Saberbay, Vader’s Vault and Genesis Custom Sabers, and the ones who record their sounds, like Kyberphonic and Saber Theory.',
  },
];

export default function CommunityPage() {
  return (
    <main id="main-content" className="min-h-screen flex flex-col">
      <MarketingHeader active="community" />

      <section
        className="relative border-b border-border-subtle py-16 md:py-20"
        aria-labelledby="community-page-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8 text-center">
          <ScrollReveal>
            <div
              className="font-mono text-xs tracking-widest mb-4 tabular-nums"
              style={{ color: 'rgb(var(--accent))' }}
            >
              01 / COMMUNITY
            </div>
            <h1
              id="community-page-heading"
              className="font-cinematic text-3xl md:text-5xl tracking-[0.08em] font-semibold uppercase text-text-primary mb-5"
            >
              Saber-builders helping saber-builders.
            </h1>
            <p className="font-sans text-[15px] md:text-base leading-relaxed text-text-secondary max-w-2xl mx-auto">
              KyberStation is a small hobby project and a first public release.
              The best way to help right now is to try it, break it, and tell us
              what broke.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section
        id="ways-in"
        className="py-12 md:py-16 border-b border-border-subtle scroll-mt-24"
        aria-labelledby="ways-in-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8">
          <ScrollReveal>
            <header className="mb-10">
              <div
                className="font-mono text-xs tracking-widest mb-3 tabular-nums"
                style={{ color: 'rgb(var(--accent))' }}
              >
                02 / WAYS IN
              </div>
              <h2
                id="ways-in-heading"
                className="font-sans text-xl md:text-2xl tracking-[0.08em] font-semibold uppercase text-text-primary"
              >
                How you can help right now.
              </h2>
            </header>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-5">
            {WAYS_IN.map((way) => (
              <article
                key={way.index}
                className="border border-border-subtle bg-bg-surface p-5 md:p-6 flex flex-col"
                style={{ borderRadius: 'var(--r-chrome, 2px)' }}
              >
                <div
                  className="font-mono text-ui-xs tracking-widest mb-3 tabular-nums"
                  style={{ color: 'rgb(var(--accent))' }}
                >
                  {way.index}
                </div>
                <h3 className="font-sans text-base tracking-[0.06em] font-semibold uppercase text-text-primary mb-3">
                  {way.title}
                </h3>
                <p className="font-sans text-[14px] leading-relaxed text-text-secondary mb-4">
                  {way.description}
                </p>
                <ul className="space-y-2 text-text-secondary text-[13px] leading-relaxed mt-auto">
                  {way.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-2">
                      <span
                        aria-hidden="true"
                        className="font-mono shrink-0 mt-[2px]"
                        style={{ color: 'rgb(var(--accent) / 0.85)' }}
                      >
                        ◆
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={BUG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-2 font-cinematic text-ui-xs tracking-[0.22em] uppercase transition-colors"
              style={{
                background: 'rgb(var(--accent) / 0.10)',
                border: '1px solid rgb(var(--accent) / 0.45)',
                color: 'rgb(var(--accent))',
                borderRadius: 'var(--r-chrome, 2px)',
              }}
            >
              Report a bug
            </a>
            <a
              href={FEATURE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-2 border border-border-light text-text-secondary hover:text-text-primary font-cinematic text-ui-xs tracking-[0.22em] uppercase transition-colors hover:bg-bg-surface"
              style={{ borderRadius: 'var(--r-chrome, 2px)' }}
            >
              Request a feature
            </a>
          </div>
        </div>
      </section>

      <section
        id="contribution-policy"
        className="py-12 md:py-16 border-b border-border-subtle scroll-mt-24"
        aria-labelledby="contribution-policy-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8">
          <ScrollReveal>
            <header className="mb-8">
              <div
                className="font-mono text-xs tracking-widest mb-3 tabular-nums"
                style={{ color: 'rgb(var(--accent))' }}
              >
                03 / SOURCE + CONTRIBUTIONS
              </div>
              <h2
                id="contribution-policy-heading"
                className="font-sans text-xl md:text-2xl tracking-[0.08em] font-semibold uppercase text-text-primary"
              >
                Contribution policy.
              </h2>
            </header>
          </ScrollReveal>

          <div className="max-w-3xl space-y-5 text-[15px] text-text-secondary leading-relaxed">
            <p>
              The source is{' '}
              <strong className="text-text-primary">MIT-licensed</strong> and
              lives on{' '}
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                GitHub
              </a>
              . Anyone can open an issue there, for a bug or for an idea.
            </p>
            <p>
              Outside pull requests{' '}
              <strong className="text-text-primary">
                are not accepted yet
              </strong>
              . This is the author&rsquo;s first public programming project and
              first GitHub project, and how to take in code from others is still
              being worked out. Better to get that right than to rush it.
            </p>
            <p>
              This may change later. Until then, the most useful thing anyone
              can do is report bugs, ask for features, and share what
              they&rsquo;ve made.
            </p>
          </div>
        </div>
      </section>

      <section
        id="roadmap"
        className="py-12 md:py-16 border-b border-border-subtle scroll-mt-24"
        aria-labelledby="roadmap-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8">
          <ScrollReveal>
            <header className="mb-10">
              <div
                className="font-mono text-xs tracking-widest mb-3 tabular-nums"
                style={{ color: 'rgb(var(--accent))' }}
              >
                04 / ROADMAP
              </div>
              <h2
                id="roadmap-heading"
                className="font-sans text-xl md:text-2xl tracking-[0.08em] font-semibold uppercase text-text-primary"
              >
                What&rsquo;s coming (planned, not shipped).
              </h2>
            </header>
          </ScrollReveal>

          <div className="grid md:grid-cols-2 gap-5">
            {ROADMAP.map((item) => (
              <article
                key={item.title}
                className="border border-border-subtle bg-bg-surface p-5 md:p-6 flex flex-col"
                style={{ borderRadius: 'var(--r-chrome, 2px)' }}
              >
                <h3 className="font-sans text-base tracking-[0.06em] font-semibold uppercase text-text-primary mb-3">
                  {item.title}
                </h3>
                <p className="font-sans text-[14px] leading-relaxed text-text-secondary flex-1">
                  {item.description}
                </p>
                <p className="font-mono text-ui-xs tracking-widest text-text-muted uppercase mt-4">
                  Planned, may change
                </p>
              </article>
            ))}
          </div>

          <p className="mt-8 max-w-3xl text-[14px] text-text-muted leading-relaxed">
            These are plans, not promises. A hobby project is done when it is
            done: this list shows the direction, not the date.
          </p>
        </div>
      </section>

      <section
        id="recognition"
        className="py-12 md:py-16 border-b border-border-subtle scroll-mt-24"
        aria-labelledby="recognition-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8">
          <ScrollReveal>
            <header className="mb-8">
              <div
                className="font-mono text-xs tracking-widest mb-3 tabular-nums"
                style={{ color: 'rgb(var(--accent))' }}
              >
                05 / STANDING ON SHOULDERS
              </div>
              <h2
                id="recognition-heading"
                className="font-sans text-xl md:text-2xl tracking-[0.08em] font-semibold uppercase text-text-primary"
              >
                Recognition.
              </h2>
            </header>
          </ScrollReveal>

          <div className="max-w-3xl mb-10 text-[15px] text-text-secondary leading-relaxed">
            <p>
              KyberStation exists because other people did a decade of work
              first. It is fan-made aggregate tooling built on top of firmware,
              hardware, prop conventions, and a community that makes Neopixel
              sabers possible in the first place. It is not a replacement for
              any of the projects below.
            </p>
          </div>
          <dl className="max-w-3xl space-y-8">
            {RECOGNITIONS.map((r) => (
              <div
                key={r.name}
                className="border-t border-border-subtle pt-6 first:border-t-0 first:pt-0"
              >
                <dt className="font-cinematic text-base tracking-[0.14em] uppercase text-text-primary mb-3 leading-snug">
                  {r.href ? (
                    <a
                      href={r.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-text-primary hover:text-accent transition-colors"
                    >
                      {r.name}
                    </a>
                  ) : (
                    r.name
                  )}
                </dt>
                <dd className="text-[15px] text-text-secondary leading-relaxed">
                  {r.contribution}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="py-14">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <p className="text-sm text-text-muted mb-5">
            Have a bug, a request, or a saber to share?
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center min-w-[200px] px-6 py-2.5 font-cinematic text-xs tracking-[0.22em] uppercase transition-colors"
              style={{
                background: 'rgb(var(--accent) / 0.10)',
                border: '1px solid rgb(var(--accent) / 0.45)',
                color: 'rgb(var(--accent))',
                borderRadius: 'var(--r-chrome, 2px)',
              }}
            >
              Open a GitHub issue
            </a>
            <Link
              href="/faq"
              className="inline-flex items-center justify-center min-w-[200px] px-6 py-2.5 border border-border-light text-text-secondary hover:text-text-primary font-cinematic text-xs tracking-[0.22em] uppercase transition-colors hover:bg-bg-surface"
              style={{ borderRadius: 'var(--r-chrome, 2px)' }}
            >
              Read the FAQ
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </main>
  );
}
