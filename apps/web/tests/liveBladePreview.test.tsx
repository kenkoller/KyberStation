// @vitest-environment jsdom
//
// ─── LiveBladePreview: the small sabers on the features page ───
//
// They use the same drawing as every other small saber, and don't move for
// people who asked for less motion or on slow computers.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import type { BladeConfig } from '@kyberstation/engine';

const drawn = vi.hoisted(() => ({ animated: [] as (boolean | undefined)[] }));
vi.mock('@/components/shared/MiniSaber', () => ({
  MiniSaber: ({ animated }: { animated?: boolean }) => {
    drawn.animated.push(animated);
    return <canvas />;
  },
}));

import { LiveBladePreview } from '@/components/marketing/LiveBladePreview';

const baseDemoConfig = (): BladeConfig =>
  ({
    name: 'demo',
    baseColor: { r: 22, g: 114, b: 243 },
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 255, b: 255 },
    blastColor: { r: 255, g: 255, b: 255 },
    dragColor: { r: 255, g: 180, b: 0 },
    style: 'stable',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 320,
    retractionMs: 420,
    shimmer: 0.07,
    ledCount: 144,
    swingFxIntensity: 0,
    noiseLevel: 0,
  }) as BladeConfig;

describe('LiveBladePreview', () => {
  let reduceMotion = false;

  beforeEach(() => {
    reduceMotion = false;
    drawn.animated.length = 0;
    document.documentElement.classList.remove('perf-lite', 'reduced-motion');
    document.body.classList.remove('reduced-motion');
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private seen: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.seen([{ isIntersecting: true }]);
      }
      disconnect() {}
      unobserve() {}
      takeRecords() { return []; }
    });
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: reduceMotion && q.includes('prefers-reduced-motion'),
      media: q,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders aria-hidden decorative wrapper with the label data attribute', () => {
    const { container } = render(
      <LiveBladePreview config={baseDemoConfig()} label="DEMO" />,
    );
    const wrapper = container.querySelector('[data-preview-label="DEMO"]');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('aria-hidden')).toBe('true');
  });

  it('renders the label text below the blade when label is provided', () => {
    const { getByText } = render(
      <LiveBladePreview config={baseDemoConfig()} label="STABLE / AZURE" />,
    );
    expect(getByText('STABLE / AZURE')).toBeTruthy();
  });

  it('omits the label slot entirely when no label prop is passed', () => {
    const { container } = render(
      <LiveBladePreview config={baseDemoConfig()} />,
    );
    expect(container.querySelector('.dot-matrix')).toBeNull();
  });

  it('moves while it is in view', () => {
    render(<LiveBladePreview config={baseDemoConfig()} />);
    expect(drawn.animated.at(-1)).toBe(true);
  });

  it('stands still on a slow computer', () => {
    document.documentElement.classList.add('perf-lite');
    render(<LiveBladePreview config={baseDemoConfig()} />);
    expect(drawn.animated).not.toContain(true);
  });

  it('stands still when the visitor asked for less motion', () => {
    reduceMotion = true;
    render(<LiveBladePreview config={baseDemoConfig()} />);
    expect(drawn.animated).not.toContain(true);
  });

  it('respects the width prop on the wrapper inner box', () => {
    const { container } = render(
      <LiveBladePreview config={baseDemoConfig()} label="W" width={240} />,
    );
    const inner = container.querySelector('div[style*="width: 240px"]');
    expect(inner).not.toBeNull();
  });

  it('forwards a custom className onto the decorative wrapper', () => {
    const { container } = render(
      <LiveBladePreview
        config={baseDemoConfig()}
        label="CN"
        className="extra-class-here"
      />,
    );
    const wrapper = container.querySelector('.extra-class-here');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('aria-hidden')).toBe('true');
  });
});
