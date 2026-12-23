'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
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
    <main
      id="main-content"
      className="min-h-screen flex items-center justify-center p-6 bg-bg-deep text-text-primary"
    >
      <div className="max-w-md space-y-4">
        <h1 className="text-ui-lg font-semibold">There&apos;s no page here</h1>
        <p className="text-ui-base text-text-secondary">
          The address may be mistyped, or the page may have moved.
        </p>
        <div className="flex gap-3">
          <Link href="/editor" className="px-3 py-1.5 rounded border border-accent-border text-accent">
            Open the editor
          </Link>
          <Link
            href="/"
            className="px-3 py-1.5 rounded border border-border-subtle text-text-secondary hover:text-text-primary"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
