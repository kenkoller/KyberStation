'use client';

import { boardClash, boardLabel, type BoardClash } from '@/lib/boardMatch';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const PICKED_V2 = 'proffie-v2.2';
const PICKED_V3 = 'proffie-v3.9';

/**
 * Whether the board of the active saber contradicts a chassis, and a way to
 * settle it. Leave `chassisId` out for the chassis the saber has.
 */
export function useBoardClash(chassisId?: string | null): { clash: BoardClash | null; settle: () => void } {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const { boardId, setBoardId } = useBoardProfile();
  // The board picker starts on a V3, so only a V2 there was chosen on purpose.
  const board = boardId === PICKED_V2 ? 'Proffie V2' : saber?.boardType;
  const clash = boardClash(board, chassisId === undefined ? saber?.hardwareProfileId : chassisId);
  const settle = () => {
    if (!clash) return;
    if (saber) updateProfile(saber.id, { boardType: boardLabel(clash.version) });
    if (boardId === PICKED_V2 && clash.version === 'V3') setBoardId(PICKED_V3);
  };
  return { clash, settle };
}

/** Says that board and chassis don't fit. Shows nothing while they do. */
export function BoardClashNote({ chassisId, onOther, className = '' }: {
  chassisId?: string | null;
  /** Before the saber list opens, so a dialog can close first. */
  onOther?: () => void;
  className?: string;
}) {
  const { clash, settle } = useBoardClash(chassisId);
  const openSaberList = useChassisPickerStore((s) => s.open);
  if (!clash) return null;
  const button = 'min-h-[32px] rounded border border-border-light px-3 text-ui-sm text-text-primary hover:border-accent hover:text-accent';
  return (
    <div role="alert" className={`rounded border border-[rgb(var(--status-warn))] p-3 text-left text-ui-sm text-text-primary ${className}`}>
      <p>{clash.text}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={button} onClick={settle}>It has a {clash.version}</button>
        <button type="button" className={button} onClick={() => { onOther?.(); openSaberList(); }}>Choose another saber</button>
      </div>
    </div>
  );
}
