'use client';

import { Button } from '@/components/editor/composition/parts';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { useBladeStore } from '@/stores/bladeStore';
import { useLiveCodeStore } from '@/stores/liveCodeStore';
import { useUIStore, type SectionId } from '@/stores/uiStore';
import { LIVE_CODE, PRESET_CODE } from '@/lib/liveCode';

const DESIGN_SECTIONS: readonly SectionId[] = [
  'blade-style', 'color', 'ignition-retraction', 'combat-effects', 'fine-tuning', 'layer-compositor', 'phases', 'reactions', 'routing',
];

/** Next to controls of the design: says when code drives the blade, so they do nothing. */
export function DesignSourceBar({ section }: { section?: SectionId }) {
  const driven = useBladeStore((s) => Boolean(s.config.importedRawCode));
  const source = useBladeStore((s) => s.config.importedSource);
  const whose = source === PRESET_CODE ? 'This preset’s own code' : source?.endsWith(LIVE_CODE) ? 'Your own code' : 'Imported code';
  const useControls = useLiveCodeStore((s) => s.useControls);
  // The page is only there for boards that run ProffieOS code.
  const proffie = useBoardProfile().boardId.startsWith('proffie');
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  if (!driven || (section && !DESIGN_SECTIONS.includes(section))) return null;
  return (
    <div role="status" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-subtle bg-bg-surface px-3 py-2 text-ui-sm text-text-primary">
      <span className="flex-1 basis-60">
        {whose} drives this blade. The controls here don’t change it.
      </span>
      {proffie && <Button onClick={() => setActiveSection('template-tree')}>Open Live code</Button>}
      <Button onClick={useControls} title="The code is set aside. Live code can bring it back, and so does Undo.">Use the controls</Button>
    </div>
  );
}
