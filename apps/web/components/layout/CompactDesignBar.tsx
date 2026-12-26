'use client';

import { SavePresetButton } from '@/components/editor/SavePresetButton';
import { PutOnSaberButton } from '@/components/layout/PutOnSaberButton';
import { ShareButton } from '@/components/layout/ShareButton';
import { UndoRedoButtons } from '@/components/layout/UndoRedoButtons';
import { headerButtonClasses } from '@/components/layout/HeaderButton';
import { HelpSwitch } from '@/components/shared/HelpSwitch';
import { EditorLevelSwitch } from '@/components/shared/EditorLevelSwitch';

/** Undo, Share, Save, Help and the level switch, for the phone and tablet editors. */
export function CompactDesignBar({ toSaber }: { /** On a phone it is at the bottom instead. */ toSaber?: boolean }) {
  return (
    <div className="flex items-center gap-1 min-[360px]:gap-1.5 px-2 py-1 border-b border-border-subtle bg-bg-secondary shrink-0">
      <UndoRedoButtons compact />
      <ShareButton />
      <SavePresetButton />
      <HelpSwitch short className={`${headerButtonClasses()} aria-pressed:border-accent aria-pressed:text-accent`} />
      {toSaber && <PutOnSaberButton className="ml-auto h-8 px-3 text-ui-sm" />}
      <EditorLevelSwitch className={toSaber ? '' : 'ml-auto'} />
    </div>
  );
}
