// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const writeText = vi.fn(async (_text: string) => {});

beforeEach(() => {
  vi.resetModules();
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => void vi.doUnmock('@/lib/sharePack/kyberGlyph'));

describe('copyShareLink', () => {
  it('copies without waiting once the encoder is there, as Safari needs', async () => {
    const { copyShareLink, preloadShareLink } = await import('@/lib/shareLink');
    preloadShareLink();
    await import('@/lib/sharePack/kyberGlyph');
    await Promise.resolve();
    void copyShareLink(DEFAULT_CONFIG);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('/editor?s='));
  });

  it('shows the link when the browser blocks copying', async () => {
    writeText.mockRejectedValueOnce(new Error('NotAllowedError'));
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null);
    const { copyShareLink } = await import('@/lib/shareLink');
    expect(await copyShareLink(DEFAULT_CONFIG)).toBe('shown');
    expect(prompt).toHaveBeenCalledExactlyOnceWith(expect.any(String), expect.stringContaining('/editor?s='));
  });

  it('tells a failed download apart from a blocked clipboard', async () => {
    vi.doMock('@/lib/sharePack/kyberGlyph', () => {
      throw new Error('ChunkLoadError');
    });
    const { copyShareLink, ShareLinkLoadError } = await import('@/lib/shareLink');
    await expect(copyShareLink(DEFAULT_CONFIG)).rejects.toBeInstanceOf(ShareLinkLoadError);
    expect(writeText).not.toHaveBeenCalled();
  });
});
