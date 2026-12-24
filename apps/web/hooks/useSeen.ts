'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * Whether an element is on screen or close to it, and whether it ever was.
 * Blade pictures are costly, so cards draw theirs only once `seen`.
 */
export function useSeen(ref: RefObject<Element>, margin = '200px'): { inView: boolean; seen: boolean } {
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const near = entries[entries.length - 1].isIntersecting;
        setInView(near);
        if (near) setSeen(true);
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, margin]);
  return { inView, seen };
}
