// The ignitions and retractions as cards with a picture, for the pickers.

import type { MiniGalleryItem } from '@/components/shared/MiniGalleryPicker';
import { getIgnitionThumbnail } from '@/lib/ignitionThumbnails';
import { getRetractionThumbnail } from '@/lib/retractionThumbnails';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';

const cards = (
  list: ReadonlyArray<{ id: string; label: string; desc: string; onSaber?: string }>,
  picture: (id: string) => { thumbnail: React.ReactNode; compactThumbnail?: React.ReactNode },
): MiniGalleryItem[] =>
  list.map((style) => ({
    id: style.id,
    label: style.label,
    thumbnail: picture(style.id).thumbnail,
    compactThumbnail: picture(style.id).compactThumbnail,
    description: style.onSaber ? `${style.desc}. On the saber: ${style.onSaber}` : style.desc,
  }));

export const IGNITION_ITEMS = cards(IGNITION_STYLES, getIgnitionThumbnail);
export const RETRACTION_ITEMS = cards(RETRACTION_STYLES, getRetractionThumbnail);
