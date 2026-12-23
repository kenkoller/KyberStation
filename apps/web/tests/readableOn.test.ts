import { describe, expect, it } from 'vitest';
import { CANVAS_THEMES } from '@/lib/canvasThemes';
import { contrast, readableOn } from '@/lib/readableOn';

describe('readableOn', () => {
  it('leaves readable colors alone', () => {
    expect(readableOn('0 0 0', '200 200 200', 7)).toBe('200 200 200');
  });
  it.each(CANVAS_THEMES.map((t) => [t.id, t.ui] as const))('%s: small text is readable on every panel', (_, ui) => {
    for (const bg of [ui.bgDeep, ui.bgPrimary, ui.bgSecondary, ui.bgSurface, ui.bgCard]) {
      expect(contrast(bg, readableOn(ui.bgCard, ui.textMuted, 5))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(bg, readableOn(ui.bgCard, ui.textSecondary, 7))).toBeGreaterThanOrEqual(6.5);
      expect(contrast(bg, ui.textPrimary)).toBeGreaterThanOrEqual(7);
    }
  });
});
