'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { HomeLink } from '@/components/shared/HomeLink';
import { withoutTrailingSlash } from '@/lib/basePath';

/**
 * GitHub Pages serves `/editor` but not `/editor/`, so an address with a
 * trailing slash lands here. Send it on to the page it meant.
 */
export default function NotFound() {
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const target = withoutTrailingSlash(window.location);
    if (target === null) return;
    setRedirecting(true);
    window.location.replace(target);
  }, []);

  if (redirecting) return null;

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <MarketingHeader />
      <main id="main-content" className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-md space-y-4">
          <h1 className="text-ui-lg font-semibold">There&apos;s no page here</h1>
          <p className="text-ui-base text-text-secondary">
            The address may be mistyped, or the page may have moved.
          </p>
          <div className="flex gap-3">
            <Link href="/editor" className="inline-flex min-h-9 items-center rounded bg-accent px-3 font-semibold text-bg-deep hover:bg-accent/90 phone:min-h-11">
              Open the editor
            </Link>
            <HomeLink className="inline-flex min-h-9 items-center rounded border border-border-light px-3 text-text-secondary hover:text-text-primary phone:min-h-11">
              Home page
            </HomeLink>
          </div>
        </div>
      </main>
    </div>
  );
}
