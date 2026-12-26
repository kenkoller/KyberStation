'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { HomeLink } from '@/components/shared/HomeLink';
import { withBasePath } from '@/lib/basePath';

const LINK = 'inline-flex min-h-6 items-center text-accent underline underline-offset-4 phone:min-h-11';

/** For addresses people may have kept: sends them on, with a link for browsers without scripts. */
export function MovedPage({ to, place }: { to: string; place: string }) {
  const router = useRouter();
  const home = to === '/';
  useEffect(() => {
    if (home) window.location.replace(withBasePath('/'));
    else router.replace(to);
  }, [home, router, to]);
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-2xl font-semibold text-text-primary">This page has moved</h1>
      <p className="mt-3 text-base text-text-secondary">
        You will find it in{' '}
        {home ? <HomeLink className={LINK}>{place}</HomeLink> : <Link href={to} className={LINK}>{place}</Link>}
        .
      </p>
    </main>
  );
}
