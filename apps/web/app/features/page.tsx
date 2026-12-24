import type { BladeConfig } from '@kyberstation/engine';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { ScrollReveal } from '@/components/marketing/ScrollReveal';
import { InlineCodePeek } from '@/components/marketing/InlineCodePeek';
import { FeatureIcon, type FeatureIconName } from '@/components/marketing/FeatureIcon';
import { LiveBladePreview } from '@/components/marketing/LiveBladePreview';
import { COUNTS } from '@/lib/marketing/counts';
import { pageMetadata } from '@/lib/marketing/pageMetadata';
import { forLeds } from '@/lib/ledColor';

export const metadata = pageMetadata({
  title: 'Features',
  description:
    `What KyberStation does: ${COUNTS.styles} blade styles, ${COUNTS.effectLooks} looks for clashes, blasts, lockups and swings, sliders that follow your swing, code for ProffieOS, and more.`,
  path: '/features',
});

interface Pillar {
  anchor: string;
  icon: FeatureIconName;
  title: string;
  intro: string;
  bullets: string[];
  code?: { language?: string; caption?: string; body: string };
}

interface DemoBlade {
  label: string;
  config: BladeConfig;
}

const baseDemoConfig = (overrides: Partial<BladeConfig>): BladeConfig =>
  ({
    name: 'demo',
    baseColor: forLeds({ r: 22, g: 114, b: 243 }),
    clashColor: forLeds({ r: 255, g: 255, b: 255 }),
    lockupColor: forLeds({ r: 255, g: 255, b: 255 }),
    blastColor: forLeds({ r: 255, g: 255, b: 255 }),
    dragColor: forLeds({ r: 255, g: 180, b: 0 }),
    style: 'stable',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 320,
    retractionMs: 420,
    shimmer: 0.07,
    ledCount: 144,
    swingFxIntensity: 0,
    noiseLevel: 0,
    ...overrides,
  }) as BladeConfig;

const DEMO_BLADES: DemoBlade[] = [
  {
    label: 'STABLE / AZURE',
    config: baseDemoConfig({
      baseColor: forLeds({ r: 22, g: 114, b: 243 }),
      style: 'stable',
    }),
  },
  {
    label: 'UNSTABLE / CRIMSON',
    config: baseDemoConfig({
      baseColor: forLeds({ r: 230, g: 30, b: 30 }),
      style: 'unstable',
      shimmer: 0.18,
    }),
  },
  {
    label: 'PULSE / VIOLET',
    config: baseDemoConfig({
      baseColor: forLeds({ r: 170, g: 60, b: 240 }),
      style: 'pulse',
      shimmer: 0.12,
    }),
  },
  {
    label: 'PHOTON / EMERALD',
    config: baseDemoConfig({
      baseColor: forLeds({ r: 30, g: 220, b: 110 }),
      style: 'photon',
    }),
  },
];

const PILLARS: Pillar[] = [
  {
    anchor: 'blade-styles',
    icon: 'blade',
    title: `${COUNTS.styles} Blade Styles`,
    intro:
      'Every style exports as real ProffieOS code, a few as close matches. Put layers over it and effects on top.',
    bullets: [
      'Stable, Unstable, Fire, Plasma Storm, Photon Blade, Pulse, Gradient, Rotoscope',
      'Crystal Shatter, Aurora, Cinder, Prism, Gravity, Data Stream, Ember',
      'React to how you move: Rolling Star, Fury, Kyber Dial, Sound Meter, Storm, Resonance, Heartbeat',
      'Also Duality, Hourglass, High Striker, Kinetic Battery, Battle Scars, Meltdown, Zen, Frequency, Comet, Living Darksaber, Dragon\'s Breath, Ghost, Light Painter. We designed these on a real saber',
      'New, and not tried on a saber yet: Two Spells, Fuel Gauge, Combo and Echo',
      'Automata, Helix, Candle, Shatter, Neutron, Darksaber',
    ],
    code: {
      caption: 'Part of the code of a steady blade',
      language: 'C++',
      body: `StylePtr<Layers<
  AudioFlicker<Rgb<0,0,255>, Mix<Int<16384>, Rgb<0,0,255>, White>>,
  BlastL<Rgb<255,255,255>>,
  SimpleClashL<Rgb<255,255,255>, 40>,
  LockupTrL<AudioFlickerL<Rgb<255,200,80>>, TrInstant, TrFade<300>, SaberBase::LOCKUP_NORMAL>,
  ...
  InOutTrL<TrWipe<300>, TrWipeIn<500>>
>>()`,
    },
  },
  {
    anchor: 'presets',
    icon: 'presets',
    title: 'Ready-made Blades',
    intro:
      'Well-known Star Wars sabers, sabers from other worlds, and our own ideas. Try one in the gallery, then open it in the editor and make it yours.',
    bullets: [
      'From Star Wars: the films, the series, and Legends',
      'From other worlds: LOTR, Marvel, DC, Zelda, Final Fantasy, Halo, Harry Potter, anime, myths',
      'Our own ideas, many of them about how you move the saber',
      'Most have only been seen on a screen so far',
      'Before you export, the editor tells you what your saber will get',
      'Search by name or character, or filter by era, side, color, style and source',
    ],
  },
  {
    anchor: 'combat-effects',
    icon: 'effects',
    title: 'Combat Effects',
    intro:
      'Try every effect while the blade is lit, and choose where on the blade it lands.',
    bullets: [
      'Clash, Lockup, Blast, Drag, Melt, Stab, Lightning, Force',
      `${COUNTS.effectLooks} looks to choose from, for swings too: Fracture, Shockwave, Frost, Ricochet, Build heat, Afterimage, Sonic boom, and more. The new ones have not been tried on a saber yet`,
      'Two ignitions in one: another one when the saber points up',
      'Lockup, drag and melt stay on until you let go',
    ],
  },
  {
    anchor: 'transitions',
    icon: 'ignition',
    title: 'Ignitions and Retractions',
    intro:
      `${COUNTS.ignitions} ways to turn the blade on and ${COUNTS.retractions} to turn it off, freely mixed. See each one move before you pick it.`,
    bullets: [
      'Ignitions: Standard, Scroll, Spark, Center Out, Wipe, Stutter, Glitch, Crackle, Fracture, Flash Fill, Pulse Wave, Drip Up, and more',
      'Retractions: Dissolve, Flicker Out, Unravel, Drain, Implode, Fade Out, and more',
      'Set how long each one takes, or build your own from steps',
      'The newer ones, and the ones you build, have not been tried on a saber yet',
    ],
  },
  {
    anchor: 'modulation',
    icon: 'routing',
    title: 'Routing',
    intro:
      'Let swing, sound, tilt, twist, battery, a clash or a blaster block move a slider while the blade is lit. The saber works it out itself. We build it with the real tools and compare it with ProffieOS on a computer, but have not tried it on a saber yet.',
    bullets: [
      `${COUNTS.routeSources} sources and ${COUNTS.routeSliders} sliders, plus the base color`,
      'For a Proffieboard, with firmware you build yourself',
      'Add, multiply, replace, or take the higher or lower one',
      'Write a formula with several sources. It says right away whether the saber can run it',
      `${COUNTS.routeRecipes} recipes to start from, such as heartbeat, breathing and battery saver`,
    ],
    code: {
      caption: 'Swing moves the shimmer',
      language: 'C++',
      body: `// live: swing -> shimmer, add 60%
AlphaL<
  Black,
  Scale<
    BrownNoiseF<Int<12000>>,
    Int<0>,
    Scale<SwingSpeed<400>, Int<3277>, Int<22938>>
  >
>`,
    },
  },
  {
    anchor: 'codegen',
    icon: 'code',
    title: 'ProffieOS Code',
    intro:
      'A whole config.h for ProffieOS 7. We check our code by building it with ProffieOS 7.12 and the same tools you would use.',
    bullets: [
      'Readable code you can edit yourself',
      'Works with the Arduino tools and the Proffieboard board manager',
      'Firmware made with it has run on two 89sabers sabers. Other sabers are untested',
      'All your presets in one file',
      'Paste ProffieOS code you already have and see it move',
    ],
  },
  {
    anchor: 'sound',
    icon: 'sound',
    title: 'Sound Font Manager',
    intro:
      'Finds your Proffie and CFX sound fonts, plays them with the blade, and gives each preset its own.',
    bullets: [
      'Reads a folder on your computer in Chrome and Edge (Brave needs a setting turned on)',
      'Swing sounds worked out with the formulas ProffieOS uses (SmoothSwing V1 and V2)',
      'See the sound as a wave while the blade hums',
      'Change the font and hear it right away',
    ],
  },
  {
    anchor: 'cards',
    icon: 'picture',
    title: 'Pictures to Share',
    intro:
      'A card with your blade on it, or an animated GIF. This part is still rough and normally off: turn it on under Experimental in the settings of the Advanced editor.',
    bullets: [
      'Themes: Deep Space, Imperial, Jedi, Light, Pure Black',
      'Layouts: Default, OG (Twitter), Instagram square, Story portrait',
      'GIFs of the blade at rest, turning on and off, or taking a hit',
      'A QR code in the corner opens the design',
    ],
  },
  {
    anchor: 'kyber-code',
    icon: 'link',
    title: 'Kyber Code Sharing',
    intro:
      'A whole design in one link. Whoever opens it gets the same design.',
    bullets: [
      'Usually a few hundred characters. Big designs make longer links',
      'Links you made earlier keep working',
      'Holds everything, routing included',
      'Nothing is uploaded: the design is in the link',
    ],
  },
  {
    anchor: 'offline',
    icon: 'private',
    title: 'Private and Local',
    intro:
      'No login. No backend. No analytics. No telemetry. Every project stays in your browser unless you export it. Installable as an app from the browser menu; opening it needs a connection.',
    bullets: [
      'Presets, sabers and settings are kept by your browser',
      'If the connection drops, what is already open keeps working',
      'Export anytime: ProffieOS code, config.h, share-card PNG, GIF, ZIP',
    ],
  },
];

const DEMO_HILTS = ['graflex', 'ren-vent', 'mpp', 'negotiator'];

export default function FeaturesPage() {
  return (
    <main id="main-content" className="min-h-screen flex flex-col">
      <MarketingHeader active="features" />

      <section
        className="relative border-b border-border-subtle py-16 md:py-20"
        aria-labelledby="features-page-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8 text-center">
          <ScrollReveal>
            <div
              className="font-mono text-xs tracking-widest mb-4 tabular-nums"
              style={{ color: 'rgb(var(--accent))' }}
            >
              FEATURE / LEDGER
            </div>
            <h1
              id="features-page-heading"
              className="font-cinematic text-3xl md:text-5xl tracking-[0.08em] font-semibold uppercase text-text-primary mb-5"
            >
              What KyberStation does
            </h1>
            <p className="font-sans text-[15px] md:text-base leading-relaxed text-text-secondary max-w-2xl mx-auto">
              The main parts, with a bit of the ProffieOS code it writes.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section
        className="relative border-b border-border-subtle py-10 md:py-12"
        aria-labelledby="features-live-now-heading"
      >
        <div className="max-w-4xl mx-auto px-6 md:px-8">
          <ScrollReveal>
            <div className="flex items-baseline justify-between gap-4 mb-6">
              <div>
                <div
                  className="font-mono text-ui-xs tracking-widest mb-1 tabular-nums"
                  style={{ color: 'rgb(var(--accent))' }}
                >
                  ● LIVE NOW
                </div>
                <h2
                  id="features-live-now-heading"
                  className="font-cinematic text-lg md:text-xl tracking-[0.08em] text-text-primary"
                >
                  The engine, running right now in your browser.
                </h2>
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-center md:justify-start gap-x-6 gap-y-10 pt-4">
              {DEMO_BLADES.map((blade, i) => (
                <LiveBladePreview
                  key={blade.label}
                  config={blade.config}
                  label={blade.label}
                  hiltId={DEMO_HILTS[i]}
                  width={184}
                  cycleLitMs={2600 + i * 400}
                />
              ))}
            </div>
            <p className="mt-6 text-[13px] text-text-muted max-w-2xl leading-relaxed">
              Every preset in the showcase renders through the same
              engine you&apos;d use to design your own. These are not
              recordings: the blades run in your browser.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="flex-1 py-12 md:py-16">
        <div className="max-w-4xl mx-auto px-6 md:px-8 space-y-12 md:space-y-16">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.anchor}
              id={pillar.anchor}
              className="scroll-mt-24"
            >
              <header className="flex items-baseline gap-3 mb-4">
                <FeatureIcon name={pillar.icon} className="h-7 w-7 self-center text-accent md:h-8 md:w-8" />
                <h2 className="font-sans text-xl md:text-2xl tracking-[0.08em] font-semibold uppercase text-text-primary">
                  {pillar.title}
                </h2>
                <a
                  href={`#${pillar.anchor}`}
                  className="ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center font-mono text-ui-xs tracking-widest text-text-muted hover:text-accent transition-colors"
                  aria-label={`Direct link to ${pillar.title}`}
                >
                  #
                </a>
              </header>
              <p className="font-sans text-[15px] leading-relaxed text-text-secondary mb-4">
                {pillar.intro}
              </p>
              <ul className="space-y-2 text-text-secondary text-[14px] leading-relaxed">
                {pillar.bullets.map((bullet) => (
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
              {pillar.code && (
                <InlineCodePeek
                  code={pillar.code.body}
                  caption={pillar.code.caption}
                  language={pillar.code.language}
                />
              )}
            </article>
          ))}
        </div>
      </section>

      <MarketingFooter />
    </main>
  );
}
