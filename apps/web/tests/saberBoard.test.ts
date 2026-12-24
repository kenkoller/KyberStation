// @vitest-environment jsdom
// Each saved saber has its own board: switching sabers switches it, and a pick is kept with the saber.
import { beforeEach, describe, expect, it } from 'vitest';
import { readStoredBoardId, writeStoredBoardId } from '@/hooks/useBoardProfile';
import { BOARD_PROFILES } from '@/lib/boardProfiles';
import { pickBoard } from '@/lib/changeSaber';
import { BOARD_NAMES, boardIdFor } from '@/lib/saberBoard';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const sabers = () => useSaberProfileStore.getState();
const make = (name: string, board: string) => sabers().createProfile(name, '', board).id;
const boardOf = (id: string) => sabers().profiles.find((p) => p.id === id)!.boardType;

describe('the board of a saber', () => {
  beforeEach(() => {
    localStorage.clear();
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
    writeStoredBoardId('proffie-v3.9');
  });

  it('comes along when you switch to it', () => {
    const [v3, v2, xeno] = [make('A', 'Proffie V3'), make('B', 'Proffie V2'), make('C', 'Xenopixel V2')];
    for (const [id, board] of [[v2, 'proffie-v2.2'], [xeno, 'xenopixel'], [v3, 'proffie-v3.9']]) {
      sabers().switchProfile(id);
      expect(readStoredBoardId()).toBe(board);
    }
    sabers().switchProfile(v3);
    sabers().deleteProfile(v3);
    expect(readStoredBoardId()).toBe('proffie-v2.2');
  });

  it('is kept with the saber when you pick another', () => {
    const [a, b] = [make('A', 'Proffie V3'), make('B', 'Proffie Clone')];
    sabers().switchProfile(a);
    pickBoard('cfx');
    expect([boardOf(a), boardOf(b)]).toEqual(['CFX', 'Proffie Clone']);
    sabers().switchProfile(b);
    expect(readStoredBoardId()).toBe('proffie-v3.9');
    pickBoard('proffie-v3.9');
    expect(boardOf(b)).toBe('Proffie Clone');
    sabers().switchProfile(a);
    expect(readStoredBoardId()).toBe('cfx');
  });

  it('works without a saber, and leaves boards the picker doesn’t have alone', () => {
    pickBoard('verso');
    expect(readStoredBoardId()).toBe('verso');
    sabers().switchProfile(make('S', 'S-RGB'));
    expect(readStoredBoardId()).toBe('verso');
  });

  it('has a name for every board in the picker', () => {
    for (const { id } of BOARD_PROFILES) expect(boardIdFor(BOARD_NAMES[id] ?? ''), id).toBe(id);
  });
});
