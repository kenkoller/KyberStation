'use client';

import { useEffect } from 'react';

/** Runs `open` once when the page was reached through `/editor?wizard=1`. */
export function useWizardLink(open: () => void): void {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('wizard') === '1') open();
    // The link counts once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
