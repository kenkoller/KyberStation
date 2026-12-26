'use client';

import { useState } from 'react';
import { RemoveSaberButton, RemoveSaberQuestion, useRemoveSaber } from '@/components/shared/RemoveSaber';
import { presets } from '@/components/shared/SaberList';
import { activeCard } from '@/lib/activeCard';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

/** The saber you work on, in the bar at the bottom. It opens upward: another saber, or a new one. */
export function SaberProfileSwitcher() {
  const profiles = useSaberProfileStore((s) => s.profiles);
  const activeProfileId = useSaberProfileStore((s) => s.activeProfileId);
  const switchProfile = useSaberProfileStore((s) => s.switchProfile);
  const createProfile = useSaberProfileStore((s) => s.createProfile);
  const askWhichSaber = useChassisPickerStore((s) => s.open);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const remove = useRemoveSaber();

  const active = profiles.find((p) => p.id === activeProfileId);

  const handleCreate = () => {
    if (!newName.trim()) return;
    const profile = createProfile(newName.trim());
    switchProfile(profile.id);
    setNewName('');
    setShowCreate(false);
    setShowDropdown(false);
    askWhichSaber('manual');
  };

  const activeDisplay = active?.name ?? 'No saber yet';

  return (
    <div className="relative">
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="flex items-center gap-1.5 whitespace-nowrap rounded-chrome border border-border-subtle px-2 py-1 text-ui-xs text-text-secondary transition-colors hover:border-border-light hover:text-text-primary"
        aria-label={`Your sabers, now ${activeDisplay}`}
        title="Switch to another of your sabers, add one or remove one"
        aria-expanded={showDropdown}
      >
        <span aria-hidden="true" className="text-accent">🗡</span>
        <span className="max-w-[140px] truncate">{activeDisplay}</span>
        <span className="text-text-muted">{showDropdown ? '\u25B2' : '\u25BC'}</span>
      </button>

      {showDropdown && (
        <div
          className="absolute bottom-full left-0 z-50 mb-1 w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg border border-border-light bg-bg-secondary shadow-xl"
        >
          <div className="max-h-72 overflow-y-auto" data-help="saber-switch">
            {profiles.length === 0 && (
              <div className="px-3 py-2 text-ui-xs text-text-muted italic">
                You haven’t added a saber yet.
              </div>
            )}
            <ul aria-label="Your sabers">
              {profiles.map((p) => (
                <li key={p.id}>
                  <div className={`flex items-center pr-1 transition-colors ${p.id === activeProfileId ? 'bg-accent-dim' : 'hover:bg-bg-surface'}`}>
                    <button
                      type="button"
                      onClick={() => { switchProfile(p.id); setShowDropdown(false); }}
                      aria-current={p.id === activeProfileId}
                      className={`flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-ui-xs ${
                        p.id === activeProfileId ? 'text-accent' : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <span className="flex-1 truncate">
                        <span className="font-medium">{p.name}</span>
                        {p.chassisType && (
                          <span className="text-text-muted ml-1">({p.chassisType})</span>
                        )}
                      </span>
                      <span className="shrink-0 text-text-muted">{presets(activeCard(p)?.entries.length ?? 0)}</span>
                    </button>
                    <RemoveSaberButton saber={p} onPress={() => remove.start(p)} />
                  </div>
                  {remove.asking === p.id && (
                    <div className="p-2">
                      <RemoveSaberQuestion saber={p} onDone={remove.stop} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-border-subtle" data-help="saber-add">
            {!showCreate ? (
              <button
                onClick={() => setShowCreate(true)}
                className="w-full text-left px-3 py-2 text-ui-xs text-accent hover:bg-bg-surface transition-colors"
              >
                + Add a saber
              </button>
            ) : (
              <div className="p-3 space-y-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="A name for it"
                  className="w-full bg-bg-deep border border-border-subtle rounded px-2 py-1.5 text-ui-xs text-text-secondary placeholder:text-text-muted"
                  aria-label="New saber name"
                  autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
                />
                <div className="flex gap-1.5">
                  <button
                    onClick={handleCreate}
                    className="flex-1 px-2 py-1.5 rounded text-ui-xs font-medium bg-accent-dim border border-accent-border text-accent hover:bg-accent/20 transition-colors"
                  >
                    Next: which saber is it?
                  </button>
                  <button
                    onClick={() => { setShowCreate(false); setNewName(''); }}
                    className="px-2 py-1.5 rounded text-ui-xs text-text-muted border border-border-subtle hover:text-text-primary transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
