import { create } from 'zustand';
import { readPreviewSaber, savedPreviewSaber, type PreviewSaber } from '@/lib/blade/previewSaber';
import { useSaberProfileStore } from './saberProfileStore';

// The hilt and blade tube in the preview. They belong to the saber that is in
// use; without a saved saber they belong to this browser. Never exported.

const KEY = 'kyberstation-preview-saber';

function lastUsed(): PreviewSaber {
  try {
    return readPreviewSaber(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return readPreviewSaber({});
  }
}

const saberInUse = () => {
  const { profiles, activeProfileId } = useSaberProfileStore.getState();
  return profiles.find((p) => p.id === activeProfileId);
};

export const usePreviewSaberStore = create<PreviewSaber & { change: (part: Partial<PreviewSaber>) => void }>((set, get) => ({
  ...readPreviewSaber(saberInUse()?.preview ?? lastUsed()),
  change: (part) => {
    set(part);
    const now = savedPreviewSaber(get());
    try {
      localStorage.setItem(KEY, JSON.stringify(now));
    } catch {
      // Not remembered, but still used for now.
    }
    const saber = saberInUse();
    if (saber) useSaberProfileStore.getState().updateProfile(saber.id, { preview: now });
  },
}));

// Another saber brings its own hilt and blade; one without keeps what is shown.
let shown = useSaberProfileStore.getState().activeProfileId;
useSaberProfileStore.subscribe(({ activeProfileId }) => {
  if (activeProfileId === shown) return;
  shown = activeProfileId;
  const preview = saberInUse()?.preview;
  if (preview) usePreviewSaberStore.setState(readPreviewSaber(preview));
});
