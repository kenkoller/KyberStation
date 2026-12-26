import { Suspense } from 'react';
import { GalleryPage } from '@/components/gallery/GalleryPage';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Gallery',
  description: 'Hundreds of lightsaber blades to try in your browser: from the films, from games and our own. Open one, change it, and put it on your saber.',
  path: '/gallery',
});

export default function GalleryRoute() {
  return (
    <Suspense fallback={null}>
      <GalleryPage />
    </Suspense>
  );
}
