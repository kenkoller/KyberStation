'use client';

import { useEffect } from 'react';

/** Runs `open` once when the page was reached through `/editor?wizard=1`. */
export function useWizardLink(open: () => void): void {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('wizard') !== '1') return;
    open();
    // The link counts once: a refresh doesn't open the wizard over your blade.
    url.searchParams.delete('wizard');
    window.history.replaceState(window.history.state, '', url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
