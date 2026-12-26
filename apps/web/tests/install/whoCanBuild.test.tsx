// @vitest-environment jsdom
// The one button is only offered for a board we can make software for.
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { softwareBoard } from '@/lib/saberPaths';
import type { SaberProfile } from '@/stores/saberProfileStore';

const boardsWeBuildFor = vi.hoisted(() => vi.fn(async (): Promise<string[]> => ['V3']));
vi.mock('@/lib/install/builder', () => ({ boardsWeBuildFor }));
import { ASK_AGAIN, useBuilder, useBuilderStore } from '@/stores/builderStore';

afterEach(cleanup);
const pasted = (customPasteConfig: string) => ({ hardwareProfileId: 'custom-paste', customPasteConfig }) as SaberProfile;

describe('who can build', () => {
  it('knows the board a saber gets software for', () => {
    expect(softwareBoard('89sabers-v3.9-bt', null)).toBe('V3');
    expect(softwareBoard('mine', { hardwareProfileId: 'sabertrio-standard' } as SaberProfile)).toBe('V2');
    expect(softwareBoard('shop-proffieboard', pasted('#include "proffieboard_v2_config.h"'))).toBe('V2');
    expect(softwareBoard('shop-proffieboard', pasted('#include "proffieboard_v3_config.h"'))).toBe('V3');
    expect(softwareBoard('shop-proffieboard', pasted('my own notes'))).toBeNull();
    for (const saber of ['xenopixel', 'other-board', 'unsure', null] as const) expect(softwareBoard(saber, null)).toBeNull();
  });

  it('says yes only for those', async () => {
    const v3 = renderHook(() => useBuilder('V3'));
    await waitFor(() => expect(v3.result.current).toBe(true));
    expect(renderHook(() => useBuilder('V2')).result.current).toBe(false);
    expect(renderHook(() => useBuilder(null)).result.current).toBe(false);
  });

  it('asks again by itself when nothing answered', async () => {
    useBuilderStore.setState({ boards: [] });
    ASK_AGAIN.splice(0, ASK_AGAIN.length, 5, 5);
    boardsWeBuildFor.mockClear().mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const v3 = renderHook(() => useBuilder('V3'));
    expect(v3.result.current).toBe(false);
    await waitFor(() => expect(v3.result.current).toBe(true));
    expect(boardsWeBuildFor).toHaveBeenCalledTimes(3);
  });
});
