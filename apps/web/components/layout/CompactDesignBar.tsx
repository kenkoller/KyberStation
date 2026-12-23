'use client';

import { SavePresetButton } from '@/components/editor/SavePresetButton';
import { ShareButton } from '@/components/layout/ShareButton';
import { UndoRedoButtons } from '@/components/layout/UndoRedoButtons';
import { EditorLevelSwitch } from '@/components/shared/EditorLevelSwitch';

/** Undo, Share, Save and the level switch, for the phone and tablet editors. */
export function CompactDesignBar() {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 border-b border-border-subtle bg-bg-secondary shrink-0">
      <UndoRedoButtons />
      <ShareButton />
      <SavePresetButton />
      <EditorLevelSwitch className="ml-auto" />
    </div>
  );
}
