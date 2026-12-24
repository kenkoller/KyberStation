'use client';

import { useRouter } from 'next/navigation';
import { SaberListButton } from '@/components/shared/SaberListButton';
import { openGalleryBlade } from '@/lib/openInEditor';

/** The saber's list where no design is open: a preset on it opens in the editor. */
export function GallerySaberList({ className, wrapperClassName }: { className: string; wrapperClassName?: string }) {
  const router = useRouter();
  return (
    <SaberListButton
      inEditor={false}
      onOpen={({ presetName, config }) => {
        openGalleryBlade({ name: presetName, config });
        router.push('/editor');
      }}
      wrapperClassName={wrapperClassName}
      className={className}
    />
  );
}
