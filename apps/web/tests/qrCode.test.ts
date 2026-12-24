// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { LAYOUT_CATALOG } from '@/lib/sharePack/card/cardLayout';
import { qrCode } from '@/lib/qrCode';

const link = (length: number) => `https://example.com/editor?s=${'aB3'.repeat(1000)}`.slice(0, length);

/** The squares of a drawn code, read back from its pixels. */
function read({ canvas, squares }: NonNullable<ReturnType<typeof qrCode>>): boolean[][] {
  const pixels = canvas.width / squares;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const dark = (x: number, y: number) => data[(y * canvas.width + x) * 4]! < 128;
  return Array.from({ length: squares }, (_, row) =>
    Array.from({ length: squares }, (_, column) => dark((column + 0.5) * pixels | 0, (row + 0.5) * pixels | 0)));
}

describe('QR codes of share links', () => {
  // The app once drew a pattern that only looked like one.
  it('hold the link itself, with the white edge phones need', () => {
    const drawn = read(qrCode(link(320))!);
    const { modules } = QRCode.create(link(320), { errorCorrectionLevel: 'L' });
    expect(drawn.length).toBe(modules.size + 8);
    drawn.forEach((line, row) => line.forEach((dark, column) => {
      const [r, c] = [row - 4, column - 4];
      const inside = r >= 0 && c >= 0 && r < modules.size && c < modules.size;
      expect(dark).toBe(inside && !!modules.get(r, c));
    }));
  });

  it('are made of whole pixels, as many as fit', () => {
    for (const { codeSize } of Object.values(LAYOUT_CATALOG)) {
      const { canvas, squares } = qrCode(link(320), codeSize)!;
      expect(canvas.width % squares).toBe(0);
      expect(canvas.width).toBeLessThanOrEqual(codeSize);
      expect(canvas.width + squares).toBeGreaterThan(codeSize);
    }
  });

  it('are left out where a phone could not read them', () => {
    expect(qrCode(link(320), 100)).toBeNull();
    expect(qrCode(link(1400))).not.toBeNull();
    expect(qrCode(link(2000))).toBeNull();
    expect(qrCode(link(3000)), 'more than any QR code holds').toBeNull();
  });
});
