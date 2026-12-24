import Link from 'next/link';
import { Reference } from '@/components/docs/Reference';
import { REFERENCE } from '@/components/docs/referenceData';
import { GUIDES } from '@/components/guides/guides';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Guides and reference',
  description:
    'Guides to design a blade and put it on your saber, step by step, and a reference you can search: styles, effects, ignitions, shortcuts and fixes.',
  path: '/docs',
});

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-bg-primary font-sans text-text-primary">
      <MarketingHeader active="docs" />
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-semibold">Guides and reference</h1>
        <p className="mt-4 text-base leading-relaxed text-text-secondary">
          New here? Start with the first guide. To look something up, search the reference below.
        </p>

        {/* Older links point to #welcome and #first-5-minutes. */}
        <section id="welcome" aria-label="Guides" className="mt-6">
          <ol id="first-5-minutes" className="space-y-3">
            {GUIDES.map((guide) => (
              <li key={guide.slug}>
                <Link
                  href={`/docs/${guide.slug}`}
                  className="group block rounded border border-border-subtle bg-bg-secondary p-4 transition-colors hover:border-accent"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="text-lg font-semibold text-accent group-hover:underline">{guide.title}</span>
                    <span className="text-ui-sm text-text-muted">About {guide.minutes} minutes</span>
                  </span>
                  <span className="mt-1 block text-base leading-relaxed text-text-secondary">{guide.summary}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <h2 id="reference" className="mt-12 scroll-mt-6 text-2xl font-semibold">
          Reference
        </h2>
        <Reference sections={REFERENCE} />
      </main>
      <MarketingFooter />
    </div>
  );
}
