// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OpenDesignNote } from '@/components/editor/output/OpenDesignNote';
import { sameDesign } from '@/lib/addToQueue';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const design = (extra: object) => ({ ...DEFAULT_CONFIG, ...extra });
const entry = (extra: object) => ({ presetName: design(extra).name ?? '', fontName: '', config: design(extra) });

describe('the note about a design that is not on the list', () => {
  beforeEach(() => {
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
    useBladeStore.setState({ config: design({ name: 'Mine', style: 'fire' }) });
  });
  afterEach(cleanup);

  it('says nothing when the open design is on the list', () => {
    render(<OpenDesignNote list={[entry({ name: 'Other' }), entry({ name: 'Mine', style: 'fire', ledCount: 100 })]} />);
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('says so when it is missing, and adds it with one press', () => {
    render(<OpenDesignNote list={[entry({ name: 'Other' })]} />);
    expect(screen.getByRole('note').textContent).toContain('Mine, is not on the list');
    fireEvent.click(screen.getByRole('button', { name: /Add to saber/ }));
    const [profile] = useSaberProfileStore.getState().profiles;
    expect(profile.cardConfigs[0].entries.map((e) => e.presetName)).toEqual(['Mine']);
  });

  it('says so when the list has an older version', () => {
    render(<OpenDesignNote list={[entry({ name: 'Mine', style: 'stable' })]} />);
    expect(screen.getByRole('note').textContent).toContain('The list has the older one');
  });

  it('compares what the blade looks like, whatever the order of the settings', () => {
    const { style, ...rest } = design({ style: 'fire' });
    expect(sameDesign({ style, ...rest } as typeof DEFAULT_CONFIG, { ...rest, style } as typeof DEFAULT_CONFIG)).toBe(true);
    expect(sameDesign(design({ shimmer: 0.1 }), design({ shimmer: 0.2 }))).toBe(false);
  });
});
