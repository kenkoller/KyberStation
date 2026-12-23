'use client';

import { useEffect, useState } from 'react';
import { useAccessibilityStore } from '@/stores/accessibilityStore';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Whether to keep things still, from the app's setting or the system's. */
export function useReducedMotion(): boolean {
  const chosen = useAccessibilityStore((s) => s.reducedMotion);
  const [system, setSystem] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.(QUERY);
    if (!query) return;
    const update = () => setSystem(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  return chosen || system;
}
