'use client';

import Link from 'next/link';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { isOnRoute } from '@/lib/basePath';
import type { SitePlace } from './siteLinks';

interface SiteLinkProps {
  href: string;
  className?: string;
  current?: boolean;
  children: ReactNode;
}

/**
 * A link to one of our pages, or to a part of one. `Link` changes the address
 * without a word when it leads to a part of the page that is open already, and
 * the page can't answer. Here the browser does that step, with `hashchange`.
 */
export function SiteLink({ href, className, current, children }: SiteLinkProps) {
  const [route, part = ''] = href.split('#');
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !isOnRoute(route!)) return;
    e.preventDefault();
    window.location.hash = part;
    if (!part) window.scrollTo(0, 0);
  };
  return (
    <Link href={href} onClick={onClick} aria-current={current ? 'page' : undefined} className={className}>
      {children}
    </Link>
  );
}

/** The part of the page that the address asks for, without the `#`. Empty until the page is in the browser. */
export function useAddressPart(): string {
  const [part, setPart] = useState('');
  useEffect(() => {
    const read = () => setPart(window.location.hash.slice(1));
    read();
    window.addEventListener('hashchange', read);
    window.addEventListener('popstate', read);
    return () => {
      window.removeEventListener('hashchange', read);
      window.removeEventListener('popstate', read);
    };
  }, []);
  return part;
}

/** My blades is a shelf in the gallery, so only the address tells the two apart. */
export function placeWithPart(place: SitePlace | undefined, part: string): SitePlace | undefined {
  return place === 'gallery' && part === 'my-blades' ? 'my-blades' : place;
}
