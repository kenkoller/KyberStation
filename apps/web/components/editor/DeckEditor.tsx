'use client';

// Edit the preset list that is already on the SD card: rename, reorder,
// change fonts, swap in designs, and leave everything else as it was.
// Reading and saving live in lib/runtimeDeck.ts.

import { useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { listFolderOnCard } from '@/lib/cardDetector';
import { aboutLeftOut, namesForCard } from '@/lib/namesForCard';
import { listAvailableFonts } from '@/lib/soundFontValidation';
import { isNameFolder, splitNameFolder, type SpokenName } from '@/lib/spokenNames';
import { setUnsavedDeck } from '@/lib/unsavedDeck';
import type { ExportPreset } from '@/lib/zipExporter';
import {
  applyDesign,
  deckProblem,
  describeStyle,
  designFromStyle,
  mainFont,
  newDeckPreset,
  readCardDeck,
  saveCardDeck,
  withFont,
  type CardDeck,
  type DeckPreset,
} from '@/lib/runtimeDeck';
import { toCss } from '@/lib/ledColor';

interface Row {
  id: number;
  preset: DeckPreset;
  /** Comes along from the list, and goes on the card with the deck. */
  spokenName?: SpokenName;
}

interface Message {
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

const TONES: Record<Message['type'], string> = {
  info: 'rgb(var(--text-secondary))',
  success: 'rgb(var(--status-ok))',
  warning: 'rgb(var(--status-warn))',
  error: 'rgb(var(--status-error))',
};

const BUTTON =
  'touch-target px-2 py-1 rounded text-ui-xs border border-border-subtle bg-bg-surface text-text-secondary ' +
  'hover:text-text-primary hover:border-border-light transition-colors disabled:opacity-40';
/** The step to take next. */
const NEXT = 'touch-target rounded bg-accent px-3 py-1.5 text-ui-sm font-semibold text-bg-deep transition-colors hover:bg-accent/90 disabled:opacity-40';
const FIELD =
  'bg-bg-primary border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary ' +
  'focus:outline-none focus:border-accent disabled:opacity-50';

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

interface DeckEditorProps {
  designs: ExportPreset[];
  disabled?: boolean;
  /** Replaces the line about the Card Writer around it; null for none. */
  intro?: string | null;
  /** False where the editor is behind this window, out of reach. */
  canEditLook?: boolean;
}

const CARD_WRITER_INTRO =
  'Change single presets and keep the rest of the deck. Write to Card below replaces the whole deck instead.';

export function DeckEditor({ designs, disabled, intro = CARD_WRITER_INTRO, canEditLook = true }: DeckEditorProps) {
  const loadPreset = useBladeStore((s) => s.loadPreset);
  const dirRef = useRef<FileSystemDirectoryHandle | null>(null);
  const nextId = useRef(0);
  const [deck, setDeck] = useState<CardDeck | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [fonts, setFonts] = useState<string[]>([]);
  const [designIndex, setDesignIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  const design = designs[designIndex] ?? designs[0];
  const presets = rows.map((r) => r.preset);
  const changed = deck !== null && JSON.stringify(presets) !== JSON.stringify(deck.presets);
  const problem = deck ? deckProblem({ installTime: deck.installTime, presets }) : null;
  const locked = busy || disabled;

  useEffect(() => {
    setUnsavedDeck(changed);
    return () => setUnsavedDeck(false);
  }, [changed]);

  const show = (loaded: CardDeck) => {
    setDeck(loaded);
    setRows(loaded.presets.map((preset) => ({ id: nextId.current++, preset })));
  };
  const edit = (id: number, change: (p: DeckPreset) => DeckPreset) =>
    setRows((all) => all.map((r) => (r.id === id ? { ...r, preset: change(r.preset) } : r)));
  const move = (index: number, by: number) =>
    setRows((all) => {
      const next = [...all];
      const [row] = next.splice(index, 1);
      next.splice(index + by, 0, row);
      return next;
    });

  const openCard = async () => {
    if (changed && !window.confirm('Open the card again and drop your unsaved deck changes?')) return;
    let dir: FileSystemDirectoryHandle;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      dir = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
    } catch {
      return; // picker closed
    }
    setBusy(true);
    try {
      const loaded = await readCardDeck(dir);
      if (!loaded) {
        setMessages([
          {
            type: 'warning',
            text: 'No preset list found here. Pick the top folder of the card. If the card is new, start the saber with it once so the saber writes its list.',
          },
        ]);
        return;
      }
      dirRef.current = dir;
      show(loaded);
      setFonts(await listAvailableFonts(dir));
      setMessages([
        { type: 'info', text: `Read ${loaded.presets.length} presets from ${loaded.source}.` },
        ...(loaded.mixedFirmware
          ? [
              {
                type: 'warning' as const,
                text: 'presets.ini and presets.tmp come from different firmware versions. If this is not the deck your saber shows, start the saber once with this card, then open it again.',
              },
            ]
          : []),
      ]);
    } catch (err) {
      setMessages([{ type: 'error', text: `Could not read the card: ${errorText(err)}` }]);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const dir = dirRef.current;
    if (!deck || !dir) return;
    setBusy(true);
    setMessages([{ type: 'info', text: 'Backing up and saving…' }]);
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const names = await namesForCard(
        rows.map(({ preset, spokenName }) => ({ name: preset.name, font: preset.font, spokenName })),
        { foldersOnCard: fonts, listOnCard: (folder) => listFolderOnCard(dir, folder) },
      );
      const named = presets.map((p, i) => ({ ...p, font: names.fonts[i]! }));
      const saved = await saveCardDeck(dir, deck, named, stamp, names.files);
      show(saved.deck);
      if (names.files.length > 0) setFonts(await listAvailableFonts(dir));
      const leftOut = aboutLeftOut(names.leftOut);
      setMessages([
        ...(leftOut ? [{ type: 'warning' as const, text: leftOut }] : []),
        ...saved.backups.map((b) => ({ type: 'info' as const, text: `Backed up ${b.from} as ${b.to}.` })),
        {
          type: 'success',
          text: `Saved ${saved.deck.presets.length} presets and checked both files. Eject the card before you take it out.`,
        },
      ]);
    } catch (err) {
      setMessages([{ type: 'error', text: `Not saved: ${errorText(err)}` }]);
    } finally {
      setBusy(false);
    }
  };

  const openInEditor = (preset: DeckPreset) => {
    const settings = designFromStyle(preset.styles[0]);
    if (!settings) return;
    const { ledCount } = useBladeStore.getState().config;
    loadPreset({ ...DEFAULT_CONFIG, ledCount, ...settings, name: preset.name });
    setMessages([
      { type: 'info', text: `"${preset.name}" is open in the editor. When it looks right, press Use design on its row.` },
    ]);
  };

  return (
    <section aria-labelledby="deck-editor-title" className="mb-4">
      <h4 id="deck-editor-title" className="text-ui-sm text-text-muted mb-1.5">
        Edit the deck on your card
      </h4>
      <div className="bg-bg-surface rounded-panel border border-border-subtle p-3 space-y-3">
        {intro && <p className="text-ui-xs text-text-secondary">{intro}</p>}
        <button type="button" className={deck ? BUTTON : NEXT} onClick={openCard} disabled={locked}>
          {deck ? 'Open card again' : 'Open card'}
        </button>

        {deck && design && (
          <>
            <label className="flex items-center gap-2 text-ui-xs text-text-muted">
              Design to use
              <select
                className={`${FIELD} flex-1 min-w-0`}
                value={designs.indexOf(design)}
                onChange={(e) => setDesignIndex(Number(e.target.value))}
                disabled={locked}
              >
                {designs.map((d, i) => (
                  <option key={i} value={i}>
                    {i === 0 ? `Open in the editor: ${d.name}` : d.name}
                  </option>
                ))}
              </select>
            </label>

            <p className="text-ui-xs text-text-muted">
              Name, sound font and place in the list can be changed right here. <strong>Use design</strong> gives a preset
              the look chosen above.{canEditLook && <> <strong>Edit look</strong> opens the preset&rsquo;s own look in the editor.</>}{' '}
              Nothing is written before you press <strong>Save deck to card</strong>.
            </p>

            <ol className="space-y-1.5">
              {rows.map(({ id, preset, spokenName }, i) => {
                const look = describeStyle(preset.styles[0] ?? '');
                const folder = mainFont(preset);
                const onCard = fonts.find((f) => f.toLowerCase() === folder.toLowerCase());
                const { nameFolder } = splitNameFolder(preset.font);
                return (
                  <li key={id} className="rounded bg-bg-primary/30 p-2 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-ui-xs text-text-muted tabular-nums w-5 text-right shrink-0">{i + 1}</span>
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-sm shrink-0 border border-border-subtle"
                        style={look.color ? { backgroundColor: toCss(look.color) } : undefined}
                      />
                      <input
                        aria-label={`Name of preset ${i + 1}`}
                        className={`${FIELD} flex-1 min-w-0`}
                        value={preset.name}
                        onChange={(e) => edit(id, (p) => ({ ...p, name: e.target.value }))}
                        disabled={locked}
                      />
                      <select
                        aria-label={`Sound font of preset ${i + 1}`}
                        className={`${FIELD} w-32 shrink-0`}
                        value={onCard ?? folder}
                        onChange={(e) => edit(id, (p) => withFont(p, e.target.value))}
                        disabled={locked}
                      >
                        {!onCard && <option value={folder}>{folder} (not on card)</option>}
                        {fonts.filter((f) => !isNameFolder(f) || f === onCard).map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pl-7">
                      <span className="text-ui-xs text-text-muted flex-1 min-w-[6rem]">
                        {look.label}
                        {(spokenName || nameFolder) && (
                          <span className="block" title={spokenName ? 'Its recording from your list goes on the card when you save the deck' : `The recording is in the folder ${nameFolder}`}>
                            {spokenName || fonts.some((f) => f.toLowerCase() === nameFolder?.toLowerCase())
                              ? 'Has a spoken name'
                              : `The folder of its spoken name, ${nameFolder}, is not on this card`}
                          </span>
                        )}
                      </span>
                      <button type="button" className={BUTTON} disabled={locked}
                        aria-label={`Use design on ${preset.name}`}
                        onClick={() => edit(id, (p) => applyDesign(p, design.config))}>
                        Use design
                      </button>
                      {canEditLook && (
                        <button type="button" className={BUTTON} disabled={locked || !designFromStyle(preset.styles[0] ?? '')}
                          aria-label={`Open ${preset.name} in the editor`}
                          title={designFromStyle(preset.styles[0] ?? '') ? undefined : 'This style can’t be opened as a design'}
                          onClick={() => openInEditor(preset)}>
                          Edit look
                        </button>
                      )}
                      <button type="button" className={BUTTON} disabled={locked || i === 0}
                        aria-label={`Move ${preset.name} up`} title="Earlier in the deck" onClick={() => move(i, -1)}>
                        ↑
                      </button>
                      <button type="button" className={BUTTON} disabled={locked || i === rows.length - 1}
                        aria-label={`Move ${preset.name} down`} title="Later in the deck" onClick={() => move(i, 1)}>
                        ↓
                      </button>
                      <button type="button" className={BUTTON} disabled={locked}
                        aria-label={`Remove ${preset.name}`}
                        onClick={() => setRows((all) => all.filter((r) => r.id !== id))}>
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-wrap gap-2">
              <button type="button" className={BUTTON} disabled={locked}
                onClick={() => {
                  const wanted = design.fontName?.split(';')[0].toLowerCase();
                  const folder = fonts.find((f) => f.toLowerCase() === wanted) ?? mainFont(deck.presets[0]);
                  const preset = newDeckPreset(deck, design.name, folder, design.config);
                  setRows((all) => [...all, { id: nextId.current++, preset, spokenName: design.spokenName }]);
                }}>
                Add it as a new preset
              </button>
              <button type="button" className={BUTTON} disabled={locked || !changed}
                onClick={() => show(deck)}>
                Undo all changes
              </button>
              <button type="button" disabled={locked || !changed || problem !== null} onClick={save}
                className={NEXT}>
                Save deck to card
              </button>
            </div>
            {changed && problem && (
              <p role="alert" className="text-ui-xs" style={{ color: TONES.error }}>
                {problem}
              </p>
            )}
            <p className="text-ui-xs text-text-muted">
              Whatever is replaced is backed up on the card first. Designs use the closest style the saber can run
              without new firmware, so some animations are simplified.
            </p>
          </>
        )}

        <div role="status" className="space-y-1">
          {messages.map((m, i) => (
            <p key={i} className="text-ui-xs" style={{ color: TONES[m.type] }}>
              {m.text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
