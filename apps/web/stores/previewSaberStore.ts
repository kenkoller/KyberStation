import { create } from 'zustand';
import { BLADE_DIAMETERS, DIFFUSION_TYPES, HILT_STYLES } from '@/lib/blade/previewSaber';

/** The hilt, tube and width of the saber in the preview. Kept in this browser, never exported. */
interface PreviewSaber {
  hilt: string;
  tube: string;
  /** In inches. */
  width: number;
}

const KEY = 'kyberstation-preview-saber';
const USUAL: PreviewSaber = { hilt: 'minimal', tube: 'medium', width: 0.875 };

function saved(): PreviewSaber {
  try {
    const { hilt, tube, width } = { ...USUAL, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    return {
      hilt: HILT_STYLES.some((h) => h.id === hilt) ? hilt : USUAL.hilt,
      tube: DIFFUSION_TYPES.some((d) => d.id === tube) ? tube : USUAL.tube,
      width: BLADE_DIAMETERS.some((d) => d.inches === width) ? width : USUAL.width,
    };
  } catch {
    return USUAL;
  }
}

export const usePreviewSaberStore = create<PreviewSaber & { change: (part: Partial<PreviewSaber>) => void }>((set, get) => ({
  ...saved(),
  change: (part) => {
    set(part);
    const { hilt, tube, width } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ hilt, tube, width }));
    } catch {
      // Not remembered, but still used for now.
    }
  },
}));
