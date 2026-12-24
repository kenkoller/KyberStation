// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { IGNITION_THUMBNAILS } from '@/lib/ignitionThumbnails';
import { RETRACTION_THUMBNAILS } from '@/lib/retractionThumbnails';
import { STYLE_THUMBNAILS } from '@/lib/styleThumbnails';

afterEach(cleanup);

// A gradient in shares of the shape draws nothing on a straight line: the
// shape has no height to take a share of.
it.each([['ignition', IGNITION_THUMBNAILS], ['retraction', RETRACTION_THUMBNAILS], ['style', STYLE_THUMBNAILS]] as const)(
  '%s pictures show their gradient lines', (_, all) => {
    let lines = 0;
    for (const [id, entry] of Object.entries(all)) {
      const { container } = render(<>{entry.thumbnail}{'compactThumbnail' in entry && entry.compactThumbnail}</>);
      for (const line of container.querySelectorAll('line[stroke^="url("]')) {
        const gradient = container.querySelector(line.getAttribute('stroke')!.slice(4, -1))!;
        expect(gradient.getAttribute('gradientUnits'), id).toBe('userSpaceOnUse');
        for (const end of ['x1', 'x2']) expect(gradient.getAttribute(end), id).toBe(line.getAttribute(end));
        lines++;
      }
      cleanup();
    }
    if (all !== STYLE_THUMBNAILS) expect(lines).toBe(4);
  });
