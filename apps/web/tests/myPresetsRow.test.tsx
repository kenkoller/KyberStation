// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useUserPresetStore } from '@/stores/userPresetStore';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/components/shared/MiniSaber', () => ({ MiniSaber: () => null }));

import { MyPresetsRow } from '@/components/gallery/MyPresetsRow';

const saved = {
  id: 'a',
  name: 'My Audit Saber',
  tags: [],
  config: { ...DEFAULT_CONFIG, name: 'My Audit Saber', style: 'fire' },
  createdAt: 1,
  updatedAt: 1,
};

beforeEach(() => {
  push.mockClear();
  useUserPresetStore.setState({ presets: [], hydrate: async () => {} });
});
afterEach(cleanup);

describe('MyPresetsRow', () => {
  it('stays out of the way until something is saved', () => {
    expect(render(<MyPresetsRow />).container.innerHTML).toBe('');
  });

  it('opens a saved preset in the editor', () => {
    useUserPresetStore.setState({ presets: [saved] });
    render(<MyPresetsRow />);
    fireEvent.click(screen.getByRole('button', { name: 'Open My Audit Saber in the editor' }));
    expect(useBladeStore.getState().config.style).toBe('fire');
    expect(push).toHaveBeenCalledWith('/editor');
  });
});
