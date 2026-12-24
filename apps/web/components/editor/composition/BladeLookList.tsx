'use client';
import { useMemo, useState } from 'react';
import { ALL_PRESETS } from '@kyberstation/presets';
import { wholeDesign } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { OptionList } from '@/components/shared/OptionList';
import { toHex } from '@/lib/simple/design';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { getBladeStyle } from '../blade-style/styleCatalog';

interface Look { key: string; name: string; from: string; config: BladeConfig }

const GALLERY: Look[] = ALL_PRESETS.map((p) => ({ key: p.id, name: p.name, from: 'Gallery', config: p.config as BladeConfig }));
/** More than this is quicker to search than to read. */
const MOST_SHOWN = 60;

/** A look from My blades or the gallery. Of a design for several blades it is the main one's. */
export function BladeLookList({ onPick }: { onPick: (look: BladeConfig) => void }) {
  const mine = useUserPresetStore((s) => s.presets);
  const [search, setSearch] = useState('');
  const found = useMemo(() => {
    const all: Look[] = [...mine.map((p) => ({ key: `mine-${p.id}`, name: p.name, from: 'My blades', config: wholeDesign(p.config) })), ...GALLERY];
    const words = search.trim().toLowerCase();
    return words ? all.filter((look) => look.name.toLowerCase().includes(words)) : all;
  }, [mine, search]);
  return (
    <div className="rounded border border-border-subtle bg-bg-deep">
      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search looks" data-help="filter"
        className="min-h-[32px] w-full border-b border-border-subtle bg-transparent px-3 text-ui-sm text-text-primary placeholder:text-text-muted" />
      <OptionList aria-label="Looks" data-help="blade-pick" className="max-h-60 overflow-y-auto">
        {found.slice(0, MOST_SHOWN).map(({ key, name, from, config }) => (
          <li key={key} role="option" aria-selected={false} onClick={() => onPick(config)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onPick(config);
            }}
            className="flex min-h-[32px] cursor-pointer items-center gap-2 px-3 text-ui-sm text-text-primary hover:bg-bg-surface focus-visible:bg-bg-surface">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-border-light" style={{ backgroundColor: toHex(config.baseColor) }} />
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <span className="shrink-0 text-ui-xs text-text-secondary">{getBladeStyle(config.style)?.label ?? config.style}, {from}</span>
          </li>
        ))}
      </OptionList>
      <p role="status" className="px-3 py-1.5 text-ui-xs text-text-secondary">
        {found.length === 0 ? 'No blades match. Try another word.' : found.length > MOST_SHOWN ? 'There are more. Type a name to find them.' : ''}
      </p>
    </div>
  );
}
