// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { BladeEngine } from '@kyberstation/engine';
import { StateGrid } from '@/components/editor/StateGrid';
import { useUIStore } from '@/stores/uiStore';

const engine = {
  captureStateFrame: vi.fn(() => new Uint8Array(144 * 3)),
  ignite: vi.fn(),
  retract: vi.fn(),
  triggerEffect: vi.fn(),
};

describe('StateGrid', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    useUIStore.setState({ showStateGrid: true });
    render(<StateGrid engineRef={{ current: engine as unknown as BladeEngine }} />);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('shows all nine states, sharing the height there is', () => {
    const rows = screen.getAllByRole('button');
    expect(rows.map((r) => r.textContent)).toEqual([
      'Off', 'Before ignition', 'Ignition', 'On', 'Clash', 'Blast', 'Lockup', 'Drag', 'Retraction',
    ]);
    for (const row of rows) {
      expect(row.className).toContain('flex-1');
      expect(row.style.height).toBe('');
    }
  });

  it('plays a state on the blade and goes back to the single blade', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Play "Retraction" on the blade' }));
    expect(engine.retract).toHaveBeenCalled();
    expect(useUIStore.getState().showStateGrid).toBe(false);
  });
});
