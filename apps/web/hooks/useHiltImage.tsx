import { useEffect, useRef, type MutableRefObject, type ReactNode } from 'react';
import type { RGB } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import type { HiltDesign } from '@/lib/hilts';

/**
 * A hilt lying down, for a canvas: that can't draw an SVG element, only an
 * image of one. `source` has to be on the page.
 */
export function useHiltImage(hilt: HiltDesign | null, crystalLight: RGB | null): { image: MutableRefObject<HTMLImageElement | null>; source: ReactNode } {
  const box = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const svg = box.current?.querySelector('svg');
    if (!svg) {
      image.current = null;
      return;
    }
    const picture = new Image();
    picture.onload = () => {
      image.current = picture;
    };
    picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    return () => {
      picture.onload = null;
    };
  }, [hilt, crystalLight]);

  return {
    image,
    source: (
      <div ref={box} hidden>
        {hilt && <HiltRenderer assembly={hilt} orientation="horizontal" longAxisSize={600} crystalLight={crystalLight} ariaLabel="" />}
      </div>
    ),
  };
}
