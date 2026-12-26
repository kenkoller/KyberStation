import Link from 'next/link';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { withBasePath } from '@/lib/basePath';
import { GUIDES, type GuideSlug } from './guides';
import { ContentsFolded, PageWithContents } from './OnThisPage';

interface GuideProps {
  slug: GuideSlug;
  /** One or two sentences under the title. */
  intro: ReactNode;
  /** `<GuideSection>`s. The list of contents is made from them. */
  children: ReactNode;
}

/** The page around a guide: title, contents, and a link to the next one. */
export function Guide({ slug, intro, children }: GuideProps) {
  const index = GUIDES.findIndex((g) => g.slug === slug);
  const guide = GUIDES[index];
  const next = GUIDES[index + 1];
  const parts = Children.toArray(children)
    .filter((part): part is ReactElement<GuideSectionProps> => isValidElement(part) && part.type === GuideSection)
    .map(({ props: { id, title } }) => ({ id, title }));
  return (
    <div className="min-h-screen bg-bg-primary font-sans text-text-primary">
      <MarketingHeader active="docs" />
      <PageWithContents parts={parts}>
        <Link href="/docs" className="inline-flex min-h-6 items-center text-ui-sm text-accent hover:underline phone:min-h-11">
          All guides
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">{guide.title}</h1>
        <p className="mt-1 text-ui-sm text-text-muted">About {guide.minutes} minutes</p>
        <div className="mt-4 text-base leading-relaxed text-text-secondary">{intro}</div>
        <div className="sticky top-0 z-10 -mx-6 mt-6 border-y border-border-subtle bg-bg-primary px-6 desktop:hidden">
          <ContentsFolded parts={parts} showPart />
        </div>
        {children}
        <div className="mt-12 border-t border-border-subtle pt-6 text-base">
          {next ? (
            <>
              <span className="text-text-secondary">Next: </span>
              <Link href={`/docs/${next.slug}`} className="inline-flex min-h-6 items-center text-accent hover:underline phone:min-h-11">
                {next.title}
              </Link>
              <p className="mt-1 text-ui-base text-text-secondary">{next.summary}</p>
            </>
          ) : (
            <Link href="/editor" className="inline-flex min-h-6 items-center text-accent hover:underline phone:min-h-11">
              Open the editor
            </Link>
          )}
        </div>
      </PageWithContents>
      <MarketingFooter />
    </div>
  );
}

interface GuideSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

/** One part of a guide. Its text goes in plain `<p>`, `<ul>`, `<ol>`, `<strong>`, `<a>` and `<code>`. */
export function GuideSection({ id, title, children }: GuideSectionProps) {
  return (
    <section
      id={id}
      className="mt-10 scroll-mt-16 space-y-3 desktop:scroll-mt-8 text-base leading-relaxed text-text-secondary [&_a]:text-accent [&_a]:inline-block [&_a]:underline [&_code]:font-mono [&_code]:text-[0.9em] [&_h3]:pt-3 [&_h3]:font-semibold [&_h3]:text-text-primary [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_strong]:font-semibold [&_strong]:text-text-primary [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6"
    >
      <h2 className="text-xl font-semibold text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

interface GuidePictureProps {
  /** Under `public`, like `/guides/first-blade/pick.jpg`. */
  src: string;
  /** What it shows, for people who can't see it. */
  alt: string;
  width: number;
  height: number;
  caption?: string;
}

export function GuidePicture({ src, alt, width, height, caption }: GuidePictureProps) {
  return (
    <figure className="py-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image server */}
      <img
        src={withBasePath(src)}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        className="h-auto w-full rounded border border-border-subtle"
      />
      {caption && <figcaption className="mt-2 text-ui-sm text-text-muted">{caption}</figcaption>}
    </figure>
  );
}

/** Something people should read before they go on. */
export function GuideNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded border border-border-subtle bg-bg-secondary p-4 text-ui-base leading-relaxed">{children}</div>
  );
}
