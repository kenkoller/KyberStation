const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

/** WCAG contrast between two "R G B" colors. */
export function contrast(a: string, b: string): number {
  const [x, y] = [a, b].map((c) => luminance(c.split(' ').map(Number)));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * The text color, moved toward white (or black, on a light background) just
 * far enough to reach this contrast. Colors that are fine stay as they are.
 */
export function readableOn(background: string, text: string, atLeast: number): string {
  const end = contrast(background, '255 255 255') >= contrast(background, '0 0 0') ? 255 : 0;
  const from = text.split(' ').map(Number);
  for (let step = 0; step <= 20; step++) {
    const color = from.map((v) => Math.round(v + (end - v) * (step / 20))).join(' ');
    if (contrast(background, color) >= atLeast) return color;
  }
  return `${end} ${end} ${end}`;
}
