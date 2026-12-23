// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TryMotion } from '@/components/editor/blade-style/TryMotion';
import { BLADE_STYLES, INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { STYLE_THUMBNAILS } from '@/lib/styleThumbnails';

afterEach(cleanup);

describe('TryMotion', () => {
  it.each(INTERACTIVE_STYLES.map((s) => [s.id, s.input] as const))('%s offers its %s input', (id, input) => {
    render(<TryMotion styleId={id} />);
    const label = { angle: 'Tilt', twist: 'Twist', swing: 'Swing', clash: /press C/, lockup: /press L/, none: /in the dark/ }[input];
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(screen.getByText(/needs firmware built from the exported config/)).toBeTruthy();
  });

  it('shows nothing for a style that does not react to motion', () => {
    const { container } = render(<TryMotion styleId="stable" />);
    expect(container.innerHTML).toBe('');
  });

  it('every style in the picker has its own thumbnail', () => {
    expect(BLADE_STYLES.filter((s) => !STYLE_THUMBNAILS[s.id]).map((s) => s.id)).toEqual([]);
  });
});
