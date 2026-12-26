'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Chevron, ContentsFolded, PageWithContents } from '@/components/guides/OnThisPage';
import { OpenLinkedFold } from '@/components/guides/OpenLinkedFold';
import { searchReference, type ReferenceLink, type ReferencePart, type ReferenceSection } from './searchReference';

const LINK = 'inline-flex min-h-6 items-center text-accent underline underline-offset-4 phone:min-h-11';

/** A section whose lists hold more than this in all shows only their titles, and each list opens. */
const LONG_SECTION = 30;

const isList = (part: ReferencePart) => Boolean(part.title && part.items?.length);

function isLong({ parts }: ReferenceSection): boolean {
  return parts.filter(isList).reduce((sum, part) => sum + part.items!.length, 0) > LONG_SECTION;
}

interface ReferenceProps {
  sections: readonly ReferenceSection[];
  /** What the page has above the reference: its title and the guides, in a part called `welcome`. */
  children?: ReactNode;
}

/** The reference with its search box and contents. Every section is in the page until someone searches. */
export function Reference({ sections, children }: ReferenceProps) {
  const [query, setQuery] = useState('');
  const { sections: shown, matches } = useMemo(() => searchReference(sections, query), [sections, query]);
  const searching = query.trim() !== '';
  const contents = useMemo(
    () => [...(searching ? [] : [{ id: 'welcome', title: 'Guides' }]), ...shown.map(({ id, title }) => ({ id, title }))],
    [searching, shown],
  );

  // Results replace a long page, so go back to where they start.
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (query && start.current && start.current.getBoundingClientRect().top < 0) start.current.scrollIntoView();
  }, [query]);

  // A link to a section the search has hidden clears the search first.
  useEffect(() => {
    const onHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id || document.getElementById(id)) return;
      flushSync(() => setQuery(''));
      document.getElementById(id)?.scrollIntoView();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <PageWithContents parts={contents}>
      <OpenLinkedFold />
      {children}
      <div ref={start} />
      <div className="sticky top-0 z-10 -mx-6 mt-4 bg-bg-primary px-6 py-3">
        <div className="flex items-center gap-4">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the reference"
            aria-label="Search the reference"
            className="min-h-11 w-full min-w-0 flex-1 rounded border border-border-light bg-bg-surface px-3 text-base text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
          />
          {contents.length > 0 && <ContentsFolded parts={contents} />}
        </div>
        <p role="status" className={searching ? 'mt-2 text-ui-sm text-text-secondary' : 'sr-only'}>
          {searching && (matches === 0 ? 'Nothing found' : matches === 1 ? '1 result' : `${matches} results`)}
        </p>
      </div>

      {shown.length === 0 ? (
        <div className="py-10 text-base text-text-secondary">
          <p>Nothing matches “{query.trim()}”. Try one shorter word.</p>
          <button type="button" onClick={() => setQuery('')} className={LINK}>
            Clear the search
          </button>
        </div>
      ) : (
        shown.map((s) => (
          <section
            key={s.id}
            id={s.id}
            aria-labelledby={`${s.id}-title`}
            className="mt-10 scroll-mt-20 text-base leading-relaxed text-text-secondary"
          >
            <h3 id={`${s.id}-title`} className="text-xl font-semibold text-text-primary">
              {s.title}
            </h3>
            {s.parts.map((part, i) => (
              // What a search finds is never folded away.
              <Part key={part.title ?? i} part={part} fold={!searching && isList(part) && isLong(s)} />
            ))}
          </section>
        ))
      )}
    </PageWithContents>
  );
}

function Part({ part, fold }: { part: ReferencePart; fold: boolean }) {
  if (fold) {
    return (
      <details id={part.id} className="group mt-3 scroll-mt-20 rounded border border-border-subtle">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-2 text-text-primary transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
          <h4 className="font-semibold">{part.title}</h4>
          <Chevron className="ml-auto" />
        </summary>
        <div className="space-y-3 px-4 pb-4 pt-1">
          <PartBody part={part} />
        </div>
      </details>
    );
  }
  return (
    <div id={part.id} className="mt-3 scroll-mt-20 space-y-3">
      {part.title && <h4 className="pt-3 font-semibold text-text-primary">{part.title}</h4>}
      <PartBody part={part} />
    </div>
  );
}

function PartBody({ part }: { part: ReferencePart }) {
  return (
    <>
      {part.text?.map((text) => <p key={text}>{text}</p>)}
      {part.items && part.items.length > 0 && (
        <ul className="space-y-2">
          {part.items.map((item) => (
            <li key={`${item.keys ?? ''}${item.name ?? item.text}`} className="break-words">
              {item.keys && (
                <kbd className="mr-2 inline-block min-w-7 rounded border border-border-light bg-bg-surface px-1.5 text-center font-mono text-ui-sm text-text-primary">
                  {item.keys}
                </kbd>
              )}
              {item.name && <strong className="font-semibold text-text-primary">{item.name}. </strong>}
              {item.text}
            </li>
          ))}
        </ul>
      )}
      {part.links?.map((link) => (
        <p key={link.href}>
          <TextLink link={link} />
        </p>
      ))}
    </>
  );
}

function TextLink({ link: { href, label } }: { link: ReferenceLink }) {
  if (href.startsWith('/')) {
    return (
      <Link href={href} className={LINK}>
        {label}
      </Link>
    );
  }
  const outside = href.startsWith('http');
  return (
    <a href={href} className={LINK} {...(outside && { target: '_blank', rel: 'noreferrer' })}>
      {label}
    </a>
  );
}
