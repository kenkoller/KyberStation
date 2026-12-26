import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { withBasePath } from '@/lib/basePath';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Licenses',
  description: 'The work of others that KyberStation passes on: ProffieOS, the compiler that runs in your browser, and the libraries your saber needs.',
  path: '/licenses',
});

const REPO = 'https://github.com/kenkoller/KyberStation';
const LINK = 'text-accent underline underline-offset-2 hover:text-text-primary';

interface Work {
  name: string;
  what: string;
  source: string;
  /** Name on screen, file in public/licenses. */
  texts: ReadonlyArray<readonly [string, string]>;
}

/** What the browser downloads when it builds software for a saber, and what ends up on the saber. */
const FOR_THE_SABER: readonly Work[] = [
  {
    name: 'ProffieOS 7.12',
    what: 'The software on your saber, by Fredrik Hübinette and many others. Two small changes let our compiler read it; they are in our source code.',
    source: 'https://github.com/profezzorn/ProffieOS/tree/v7.12',
    texts: [['GPL 3.0', 'gpl-3.0.txt']],
  },
  {
    name: 'Arduino core for the Proffieboard 4.6',
    what: 'The part that knows the board, by Thomas Roell and Fredrik Hübinette, with files from Arduino, ARM and STMicroelectronics. Also with small changes for our compiler.',
    source: 'https://github.com/profezzorn/arduino-proffieboard/tree/v4.4', // what the Arduino IDE calls 4.6
    texts: [
      ['LGPL 2.1', 'lgpl-2.1.txt'],
      ['Other notices', 'proffieboard-core.txt'],
    ],
  },
  {
    name: 'GCC 14.2 runtime and Newlib 4.4',
    what: 'Small routines that every program for this chip needs, from the Arm GNU toolchain made by the xPack project.',
    source: 'https://github.com/xpack-dev-tools/arm-none-eabi-gcc-xpack',
    texts: [
      ['GPL 3.0', 'gpl-3.0.txt'],
      ['with the runtime exception', 'gcc-runtime-exception.txt'],
      ['Newlib', 'newlib.txt'],
    ],
  },
  {
    name: 'Clang and LLD',
    what: 'The compiler that turns your blades into software. It runs in your browser and does not end up on your saber. We build it ourselves from the LLVM project’s code, with the changes of YoWASP.',
    source: 'https://github.com/kenkoller/kyberstation-compiler',
    texts: [
      ['Apache 2.0 with LLVM exceptions', 'llvm.txt'],
      ['wasi-libc', 'wasi-libc.txt'],
    ],
  },
];

function List({ works }: { works: readonly Work[] }) {
  return (
    <ul className="mt-5 divide-y divide-border-subtle border-y border-border-subtle">
      {works.map((work) => (
        <li key={work.name} className="py-5">
          <h3 className="text-base font-semibold text-text-primary">{work.name}</h3>
          <p className="mt-1.5">{work.what}</p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            <a href={work.source} target="_blank" rel="noopener noreferrer" className={LINK}>
              Source code
            </a>
            {work.texts.map(([name, file]) => (
              <a key={file} href={withBasePath(`/licenses/${file}`)} className={LINK}>
                {name}
              </a>
            ))}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function LicensesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-6 py-14 text-[15px] leading-relaxed text-text-secondary md:px-8">
        <h1 className="font-cinematic text-3xl font-semibold uppercase tracking-[0.08em] text-text-primary md:text-4xl">Licenses</h1>
        <p className="mt-5">
          KyberStation&apos;s own code is free to use, change and share under the{' '}
          <a href={withBasePath('/licenses/kyberstation-mit.txt')} className={LINK}>
            MIT license
          </a>
          , and all of it is{' '}
          <a href={REPO} target="_blank" rel="noopener noreferrer" className={LINK}>
            on GitHub
          </a>
          . It stands on the work of others.
        </p>

        <section aria-labelledby="for-the-saber" className="mt-12">
          <h2 id="for-the-saber" className="text-xl font-semibold text-text-primary">
            When the app builds software for your saber
          </h2>
          <p className="mt-3">
            Your browser then downloads the works below. The finished software falls under the GPL 3.0, because ProffieOS is in
            it. For you that means: use it as you like. If you give the finished software to somebody else, give them its
            source code too. That is the config.h you can save in the app, together with ProffieOS.
          </p>
          <List works={FOR_THE_SABER} />
          <p className="mt-4">
            Our changes and the way these files are made:{' '}
            <a href={`${REPO}/tree/main/scripts/browser-builder`} target="_blank" rel="noopener noreferrer" className={LINK}>
              scripts/browser-builder
            </a>
            .
          </p>
        </section>

        <section aria-labelledby="the-app" className="mt-12">
          <h2 id="the-app" className="text-xl font-semibold text-text-primary">
            In the app itself
          </h2>
          <p className="mt-3">
            The letters on screen are Inter, JetBrains Mono, Orbitron and Exo 2, under the{' '}
            <a href={withBasePath('/licenses/fonts-ofl.txt')} className={LINK}>
              SIL Open Font License
            </a>
            . The app is made with React, Next.js, Three.js and other free libraries, all{' '}
            <a href={`${REPO}/blob/main/pnpm-lock.yaml`} target="_blank" rel="noopener noreferrer" className={LINK}>
              listed in our source code
            </a>
            .
          </p>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
