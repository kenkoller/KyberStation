'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** A part of a page that a link can lead to. */
export interface PagePart {
  id: string;
  title: string;
}

/** Where a part starts to count as the one being read, from the top of the window. */
const READING_LINE = 120;

/** The part being read, by its id. Null above the first one. */
function usePartInView(parts: readonly PagePart[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  const chosen = useRef('');
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const { scrollHeight } = document.documentElement;
      const left = scrollHeight - window.innerHeight - window.scrollY;
      const top = (id: string) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity;
      // The last parts never reach the top of the window, so the line comes down to meet them.
      const nearEnd = Math.max(0, 1 - left / window.innerHeight);
      const line = READING_LINE + nearEnd * (window.innerHeight - READING_LINE);
      const picked = top(chosen.current);
      if (nearEnd > 0 && picked > 0 && picked < window.innerHeight) return setCurrent(chosen.current);
      setCurrent(parts.filter(({ id }) => top(id) <= line).at(-1)?.id ?? null);
    };
    const soon = () => { frame ||= requestAnimationFrame(look); };
    const onHash = () => {
      chosen.current = window.location.hash.slice(1);
      soon();
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
    };
  }, [parts]);
  return current;
}

function Links({ parts, current }: { parts: readonly PagePart[]; current: string | null }) {
  return (
    <ol className="border-l border-border-light text-ui-base">
      {parts.map(({ id, title }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={id === current ? 'location' : undefined}
            className={`-ml-px flex min-h-8 items-center border-l-2 py-1 pl-3.5 leading-snug transition-colors hover:text-text-primary phone:min-h-11 ${
              id === current ? 'border-accent text-accent' : 'border-transparent text-text-secondary'
            }`}
          >
            {title}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** The list of contents beside the text. It stays in view, and marks the part being read. For wide windows. */
export function ContentsBeside({ parts }: { parts: readonly PagePart[] }) {
  const current = usePartInView(parts);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    // Only the list moves, never the page.
    const link = box.current?.querySelector<HTMLElement>('[aria-current]');
    if (!box.current || !link) return;
    const { top, bottom } = box.current.getBoundingClientRect();
    const at = link.getBoundingClientRect();
    if (at.top < top + 40 || at.bottom > bottom - 40) box.current.scrollTop += at.top - (top + bottom) / 2;
  }, [current]);
  return (
    <nav
      ref={box}
      aria-label="On this page"
      className="sticky top-0 hidden max-h-screen self-start overflow-y-auto overscroll-contain py-10 desktop:block"
    >
      <p className="mb-3 text-ui-sm font-semibold text-text-primary">On this page</p>
      <Links parts={parts} current={current} />
    </nav>
  );
}

/**
 * The same list for small windows, folded. Put it in a bar that is `sticky`:
 * the list opens over the page, below that bar.
 */
export function ContentsFolded({ parts, showPart = false }: { parts: readonly PagePart[]; showPart?: boolean }) {
  const current = usePartInView(parts);
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) box.current?.removeAttribute('open');
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  const title = parts.find(({ id }) => id === current)?.title;
  return (
    <details ref={box} className="group min-w-0 desktop:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-ui-base font-semibold text-text-primary [&::-webkit-details-marker]:hidden">
        <span className="shrink-0">On this page</span>
        {showPart && title && <span className="truncate font-normal text-text-secondary">{title}</span>}
        <Chevron className="ml-auto" />
      </summary>
      <nav
        aria-label="On this page"
        onClick={(e) => {
          if ((e.target as Element).closest('a')) box.current?.removeAttribute('open');
        }}
        className="absolute inset-x-0 top-full max-h-[65vh] overflow-y-auto overscroll-contain border-b border-border-light bg-bg-secondary px-6 py-3"
      >
        <Links parts={parts} current={current} />
      </nav>
    </details>
  );
}

/** The frame of a long page: the text, and on wide windows its contents beside it. */
export function PageWithContents({ parts, children }: { parts: readonly PagePart[]; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-6 desktop:grid desktop:grid-cols-[minmax(0,48rem)_minmax(13rem,1fr)] desktop:gap-x-16 desktop:px-8">
      <main id="main-content" className="mx-auto min-w-0 max-w-3xl py-10 desktop:mx-0">
        {children}
      </main>
      <ContentsBeside parts={parts} />
    </div>
  );
}

/** The arrow of a fold. Its `<details>` needs the class `group`. */
export function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`h-4 w-4 shrink-0 fill-none stroke-current stroke-[1.6] motion-safe:transition-transform group-open:rotate-180 ${className}`}
    >
      <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
