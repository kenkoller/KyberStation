// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { decodeGlyphToConfig } from '@/lib/sharePack/kyberGlyph';
import { ShowcaseGrid } from '@/components/marketing/ShowcaseGrid';

vi.mock('@/components/shared/MiniSaber', () => ({ MiniSaber: () => null }));

describe('the showcase page', () => {
  it('opens each blade under the name on its card', () => {
    const { container } = render(<ShowcaseGrid />);
    const cards = [...container.querySelectorAll('a')];
    expect(cards.length).toBeGreaterThan(15);
    for (const card of cards) {
      const glyph = card.getAttribute('href')!.split('?s=')[1];
      expect(card.getAttribute('aria-label')).toBe(`Open ${decodeGlyphToConfig(glyph).name} in the editor`);
    }
  });
});
