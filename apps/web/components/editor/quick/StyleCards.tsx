'use client';

import { MiniGalleryPicker } from '@/components/shared/MiniGalleryPicker';
import { aboutKey } from '@/lib/about';
import { getStyleThumbnail } from '@/lib/styleThumbnails';
import { useBladeStore } from '@/stores/bladeStore';
import { BLADE_STYLES } from '../blade-style/styleCatalog';

const ITEMS = BLADE_STYLES.map((s) => ({ id: s.id, label: s.label, thumbnail: getStyleThumbnail(s.id).thumbnail, description: s.desc, about: aboutKey('style', s.id) }));

/** Every style with a picture. */
export function StyleCards() {
  const style = useBladeStore((s) => s.config.style);
  const setStyle = useBladeStore((s) => s.setStyle);
  return <MiniGalleryPicker items={ITEMS} activeId={style} onSelect={setStyle} columns={4} ariaLabel="Blade style" />;
}
