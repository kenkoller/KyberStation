'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { searchReference, type ReferenceLink, type ReferencePart, type ReferenceSection } from './searchReference';

const LINK = 'inline-flex min-h-6 items-center text-accent underline underline-offset-4';

/** The reference with its search box. Every section is in the page until someone searches. */
export function Reference({ sections }: { sections: readonly ReferenceSection[] }) {
  const [query, setQuery] = useState('');
  const { sections: shown, matches } = useMemo(() => searchReference(sections, query), [sections, query]);
  const searching = query.trim() !== '';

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
    <>
      <div ref={start} />
      <div className="sticky top-0 z-10 -mx-6 mt-4 bg-bg-primary px-6 py-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the reference"
          aria-label="Search the reference"
          className="min-h-11 w-full rounded border border-border-light bg-bg-surface px-3 text-base text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
        />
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
        <>
          {!searching && (
            <nav aria-label="In the reference" className="mt-3 rounded border border-border-subtle p-4">
              <ul className="gap-x-6 text-ui-base sm:columns-2">
                {shown.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="inline-flex min-h-7 items-center text-accent hover:underline">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {shown.map((s) => (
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
                <Part key={part.title ?? i} part={part} />
              ))}
            </section>
          ))}
        </>
      )}
    </>
  );
}

function Part({ part }: { part: ReferencePart }) {
  return (
    <div id={part.id} className="mt-3 scroll-mt-20 space-y-3">
      {part.title && <h4 className="pt-3 font-semibold text-text-primary">{part.title}</h4>}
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
    </div>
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
