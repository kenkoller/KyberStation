'use client';

import { useEffect } from 'react';

function openTo(id: string): void {
  const target = id ? document.getElementById(id) : null;
  let closed = false;
  for (let fold = target?.closest('details'); fold; fold = fold.parentElement?.closest('details')) {
    closed ||= !fold.open;
    fold.open = true;
  }
  if (closed) target!.scrollIntoView();
}

const partOf = (address: string) => decodeURIComponent(address.split('#')[1] ?? '');

/**
 * For a page with folded parts: a link such as `/changelog#v0-24-0` opens the
 * part it leads to. A browser opens what holds a heading, but not a fold that
 * is itself the target, and not every browser does that.
 */
export function OpenLinkedFold(): null {
  useEffect(() => {
    const onHash = () => openTo(partOf(window.location.hash));
    // The same link a second time changes no address.
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element).closest?.('a[href^="#"]')?.getAttribute('href');
      if (href && href === window.location.hash) openTo(partOf(href));
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return null;
}
