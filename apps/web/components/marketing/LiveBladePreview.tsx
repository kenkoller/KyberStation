'use client';

import { useEffect, useRef, useState } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { smallSaber } from '@/lib/blade/smallSaber';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface LiveBladePreviewProps {
  config: BladeConfig;
  hiltId?: string;
  label?: string;
  /** Hilt and blade together, in CSS pixels. */
  width?: number;
  cycleLitMs?: number;
  className?: string;
}

/**
 * A small saber that lights up and goes out by itself, for the marketing
 * pages. It stands still, lit, while it's out of view, and for people who
 * asked for less motion or have a slow computer.
 */
export function LiveBladePreview({
  config,
  hiltId = 'graflex',
  label,
  width = 200,
  cycleLitMs = 3000,
  className,
}: LiveBladePreviewProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || document.documentElement.classList.contains('perf-lite')) return;
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting));
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`relative inline-block ${className ?? ''}`}
      style={{ width }}
      aria-hidden="true"
      data-preview-label={label ?? ''}
    >
      <MiniSaber
        config={config}
        hiltId={hiltId}
        orientation="horizontal"
        {...smallSaber(width)}
        dwellMs={cycleLitMs}
        animated={inView && !reducedMotion}
        fps={30}
      />
      {label ? (
        <div className="dot-matrix tabular-nums relative mt-5 text-center text-ui-xs opacity-70">{label}</div>
      ) : null}
    </div>
  );
}
