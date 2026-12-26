'use client';

import { memo, useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { smallSaber } from '@/lib/blade/smallSaber';
import { useSeen } from '@/hooks/useSeen';
import { useAddressPart } from '@/components/marketing/SiteLink';
import { exportAllBlades, importBlades } from '@/lib/backup';
import { MY_BLADES } from '@/lib/galleryAddress';
import { openOwnBlade } from '@/lib/openInEditor';
import { toast } from '@/lib/toastManager';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { FitNote } from './BladeFit';
import { GALLERY_PLAIN } from './BladeDetails';

interface YoursShelfProps {
  /** Key of the card now moving, if any. Only one moves at a time. */
  activeKey: string | null;
  /** Keep every blade still, for reduced motion. */
  still: boolean;
  onActivate: (key: string) => void;
  onDeactivate: (key: string) => void;
  /** Cards for the library presets marked with a heart. */
  favorites: ReactNode[];
}

/**
 * The visitor's saved blades and favorites, with a way to back them up. While
 * there are none it only shows when the address asks for it, as the site's
 * menu does.
 */
export function YoursShelf({ activeKey, still, onActivate, onDeactivate, favorites }: YoursShelfProps): JSX.Element | null {
  const presets = useUserPresetStore((s) => s.presets);
  const hydrate = useUserPresetStore((s) => s.hydrate);
  const fileRef = useRef<HTMLInputElement>(null);
  const askedFor = useAddressPart() === MY_BLADES;
  const empty = presets.length === 0 && favorites.length === 0;

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (empty && !askedFor) return null;
  return (
    // The margin keeps the browser from scrolling the whole page to this shelf: it is the first of its list.
    <section id={MY_BLADES} aria-labelledby="shelf-yours" className="scroll-mt-[100vh] pt-4" data-testid="gallery-yours">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-2">
        <h2 id="shelf-yours" className="text-ui-xl font-semibold text-text-primary">
          My blades
        </h2>
        <div className="ml-auto flex gap-2">
          {presets.length > 0 && (
            <button type="button" className={GALLERY_PLAIN} onClick={exportAllBlades} title="Save all your blades as one file">
              Export all
            </button>
          )}
          <button
            type="button"
            className={GALLERY_PLAIN}
            onClick={() => fileRef.current?.click()}
            title="Add blades from an exported file"
          >
            Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            hidden
            data-testid="import-blades"
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Cleared so the same file can be picked again.
              e.target.value = '';
              if (file) void importBlades(file);
            }}
          />
        </div>
      </div>
      {empty ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pb-3">
          <p className="text-ui-md text-text-secondary">
            Nothing here yet. Blades you save, and the ones you mark with a heart, wait for you here.
          </p>
          <Link href="/editor" className={GALLERY_PLAIN}>
            Design a blade
          </Link>
        </div>
      ) : (
        <ul className="flex gap-3 overflow-x-auto px-4 pb-2">
          {presets.map((preset) => (
            <SavedCard
              key={preset.id}
              preset={preset}
              active={activeKey === `saved:${preset.id}`}
              still={still}
              onActivate={onActivate}
              onDeactivate={onDeactivate}
            />
          ))}
          {favorites}
        </ul>
      )}
    </section>
  );
}

interface SavedCardProps {
  preset: UserPreset;
  active: boolean;
  still: boolean;
  onActivate: (key: string) => void;
  onDeactivate: (key: string) => void;
}

const SavedCard = memo(function SavedCard({ preset, active, still, onActivate, onDeactivate }: SavedCardProps): JSX.Element {
  const router = useRouter();
  const ref = useRef<HTMLLIElement>(null);
  const { inView, seen } = useSeen(ref);
  const key = `saved:${preset.id}`;

  const open = () => {
    openOwnBlade(preset);
    router.push('/editor');
  };

  const remove = () => {
    if (!window.confirm(`Delete "${preset.name}"? This cannot be undone.`)) return;
    useUserPresetStore.getState().deletePreset(preset.id);
    toast.success(`Deleted "${preset.name}"`);
  };

  return (
    <li
      ref={ref}
      onMouseEnter={() => onActivate(key)}
      onMouseLeave={() => onDeactivate(key)}
      className="relative flex w-[180px] shrink-0 flex-col overflow-hidden rounded-lg border border-border-subtle bg-bg-card/60 hover:border-accent-border"
    >
      <button
        type="button"
        onClick={open}
        onFocus={() => onActivate(key)}
        onBlur={() => onDeactivate(key)}
        aria-label={`Open ${preset.name} in the editor`}
        className="flex flex-1 flex-col items-center px-3 pt-5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <span className="flex items-end" style={{ minHeight: 216 }}>
          {seen && (
            <MiniSaber
              config={preset.config as BladeConfig}
              hiltId="graflex"
              {...smallSaber(216)}
              controlledIgnited
              animated={active && inView && !still}
              trick
              fps={30}
            />
          )}
        </span>
        <span className="mt-2 w-full break-words text-ui-md font-semibold text-text-primary line-clamp-2">
          {preset.name}
        </span>
        {preset.description && (
          <span className="w-full text-ui-xs text-text-secondary line-clamp-2">{preset.description}</span>
        )}
      </button>
      <OnSaberButton name={preset.name} config={preset.config as BladeConfig} source={{ type: 'custom', userPresetId: preset.id }} className="absolute left-1.5 top-1.5 z-20 phone:h-11 phone:w-11" />
      <div className="flex items-center justify-between gap-2 p-3">
        <FitNote config={preset.config} />
        <button
          type="button"
          onClick={remove}
          aria-label={`Delete ${preset.name}`}
          className="ml-auto min-h-7 rounded px-1 text-ui-sm text-text-muted hover:text-red-400 phone:min-h-11 phone:px-2"
        >
          Delete
        </button>
      </div>
    </li>
  );
});
