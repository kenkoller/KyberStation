'use client';

import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { openGalleryBlade } from '@/lib/openInEditor';
import { BladeDetails, BladeHero, CopyLinkButton, GALLERY_MAIN } from './BladeDetails';
import { useBladeTryOut } from './BladeTryOut';

/** The blade picked in the List view, large and next to the list. */
export function GalleryColumnB({ preset }: { preset: Preset | null }): JSX.Element {
  if (preset === null) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center" data-testid="gallery-column-b-empty">
        <p className="max-w-sm text-ui-sm leading-relaxed text-text-secondary">
          Nothing matches. Take away a filter or try another word.
        </p>
      </div>
    );
  }
  return <Chosen key={preset.id} preset={preset} />;
}

function Chosen({ preset }: { preset: Preset }) {
  const router = useRouter();
  const tryOut = useBladeTryOut(preset.config as BladeConfig, 476, preset.shape, 120);
  return (
    <div className="flex h-full overflow-y-auto" data-testid="gallery-column-b-detail" data-preset-id={preset.id}>
      <BladeHero preset={preset} tryOut={tryOut} className="w-[240px] py-8" />
      <div className="min-w-0 flex-1 space-y-5 px-6 py-8">
        <BladeDetails
          preset={preset}
          tryOut={tryOut}
          actions={
            <div className="flex shrink-0 items-center gap-2">
              <CopyLinkButton config={preset.config as BladeConfig} />
              <button
                type="button"
                onClick={() => {
                  openGalleryBlade(preset);
                  router.push('/editor');
                }}
                className={GALLERY_MAIN}
                data-testid="gallery-detail-load"
              >
                Open in the editor
              </button>
            </div>
          }
        />
      </div>
    </div>
  );
}
