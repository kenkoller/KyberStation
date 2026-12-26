import { Suspense } from 'react';
import { pageMetadata } from '@/lib/marketing/pageMetadata';
import { CURATED_BLADES } from './blades';
import { PocketSaber } from './PocketSaber';

export const metadata = pageMetadata({
  title: 'Saber on your phone',
  description: 'One blade at a time, as large as your screen. Turn it on, see what it does, and go to the next.',
  path: '/m',
});

export default function PocketSaberPage() {
  return (
    <Suspense fallback={null}>
      <PocketSaber blades={CURATED_BLADES} />
    </Suspense>
  );
}
