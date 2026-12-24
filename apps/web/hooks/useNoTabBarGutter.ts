'use client';

import { useEffect } from 'react';

/** The editor has no site tab bar, so it takes back the space kept for it. */
export function useNoTabBarGutter(): void {
  useEffect(() => {
    const before = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '0';
    return () => {
      document.body.style.paddingBottom = before;
    };
  }, []);
}
