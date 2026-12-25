'use client';

// "What do you have?", then one recommended way with its steps in order.
// Everything else is under "Other ways". The advice itself is in
// lib/saberPaths.ts, shared with the simple editor.

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { separateBlades } from '@kyberstation/hardware-profiles';
import { guideHref } from '@/components/guides/guides';
import { BoardClashNote, useBoardClash } from '@/components/shared/BoardClashNote';
import { NamesNote, WITH_NAMES } from './NamesNote';
import { OpenDesignNote } from './OpenDesignNote';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import {
  ALL_SABERS,
  alternativeWay,
  buildSettingsFile,
  chassisOf,
  describeWay,
  downloadText,
  FLASH_GUIDE_URL,
  knownSaber,
  openDesign,
  queuedDesigns,
  recommendedWay,
  softwareBoard,
  rememberSaber,
  soundFolders,
  stepsFor,
  type SaberId,
} from '@/lib/saberPaths';
import { toast } from '@/lib/toastManager';
import { useWholeDesign } from '@/lib/blades';
import { PutOnSaber } from '@/components/install/PutOnSaber';
import { useBuilder } from '@/stores/builderStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';
import type { OpenTool } from './OutputPage';
import { propChoice, propWarnings } from '@/lib/propFiles';

interface ExportGuideProps {
  /** The saber chosen here; null follows the one already set up. */
  picked: SaberId | null;
  onPick: (saber: SaberId) => void;
  onOpen: OpenTool;
  /** Called before another dialog opens, so a host dialog can close first. */
  onLeave?: () => void;
}

const PRIMARY =
  'min-h-11 px-5 py-2 rounded text-ui-base font-semibold bg-accent text-bg-deep hover:bg-accent/90 transition-colors';

/** The board picked in the editor's status bar, when it isn't a Proffieboard. */
function saberFromBoard(boardId: string): SaberId | null {
  if (boardId.startsWith('xenopixel')) return 'xenopixel';
  return boardId.startsWith('proffie') ? null : 'other-board';
}

export function ExportGuide({ picked, onPick, onOpen, onLeave }: ExportGuideProps) {
  const config = useWholeDesign();
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const editMode = useUIStore((s) => s.editMode);
  const openSaberList = useChassisPickerStore((s) => s.open);
  const { boardId } = useBoardProfile();
  // The saber the other way was asked for, so a new choice starts at the recommended one.
  const [otherWayFor, setOtherWayFor] = useState<SaberId | null>(null);

  const known = knownSaber(profile, ALL_SABERS);
  const saber = picked ?? saberFromBoard(boardId) ?? known;
  const canBuild = useBuilder(softwareBoard(saber, profile));
  const recommended = saber && recommendedWay(saber, profile, canBuild);
  const other = saber && alternativeWay(saber, profile, canBuild);
  const onOtherWay = other !== null && otherWayFor === saber;
  const way = onOtherWay ? other : recommended;
  const info = saber && way && describeWay(way, saber, profile, config, canBuild);
  const otherInfo = saber && other && describeWay(other, saber, profile, config, canBuild);
  /** The app does it all; the steps are for who wants to do it by hand. */
  const oneButton = way === 'software' && canBuild;

  const chassisId = chassisOf(saber, profile);
  const { clash } = useBoardClash(chassisId);

  const queued = queuedDesigns(profile);
  const designs = queued ?? [openDesign(config)];
  const steps = way ? stepsFor(way, soundFolders(designs)) : [];

  const buttonWarnings =
    way === 'software' || way === 'paste-config'
      ? propWarnings(
          propChoice(config),
          saber === 'mine' ? profile?.hardwareProfileId : saber === 'shop-proffieboard' ? 'custom-paste' : saber ?? undefined,
          designs.map((d) => d.config),
          saber === 'mine' ? separateBlades(profile?.layout) : 0,
        )
      : [];

  const downloadConfig = () => {
    rememberSaber(saber);
    const file = buildSettingsFile(designs, {
      editMode,
      ...propChoice(config),
    });
    if (!file) {
      toast.error("This saber isn't set up yet. Choose it from the saber list first.");
      return;
    }
    downloadText(file, 'config.h');
    toast.success('config.h is downloaded. Next, back up your saber.');
  };

  const guide = (
    <a
      href={FLASH_GUIDE_URL}
      target="_blank"
      rel="noreferrer"
      className="min-h-11 inline-flex items-center text-ui-base text-accent underline"
    >
      Flash Guide
    </a>
  );

  let action: ReactNode = null;
  if (way === 'sd-card') {
    action =
      'showDirectoryPicker' in window ? (
        <button
          type="button"
          className={PRIMARY}
          onClick={() => {
            rememberSaber(saber);
            onOpen('export-card', 'proffie_runtime');
          }}
        >
          Open the SD card page
        </button>
      ) : (
        <p role="note" className="text-ui-base text-text-primary">
          This browser can&apos;t write to SD cards. Save or share your blade, then open it in Chrome or Edge on a
          computer.
        </p>
      );
  } else if (way === 'software') {
    // No file for the wrong board: the note asks which one it is first.
    action = !clash && (
      <>
        <button type="button" className={PRIMARY} onClick={downloadConfig}>
          Download config.h
        </button>
        {guide}
        <Link
          href={guideHref('update-mode')}
          target="_blank"
          className="min-h-11 inline-flex items-center text-ui-base text-accent underline"
        >
          Guide: update mode (DFU)
        </Link>
      </>
    );
  } else if (way === 'paste-config') {
    action = (
      <button
        type="button"
        className={PRIMARY}
        onClick={() => {
          onLeave?.();
          openSaberList();
        }}
      >
        Open the saber list
      </button>
    );
  } else if (way === 'xenopixel' || way === 'notes') {
    action = (
      <button
        type="button"
        className={PRIMARY}
        onClick={() => onOpen('export-card', way === 'notes' ? 'cfx' : 'xenopixel')}
      >
        {way === 'notes' ? 'Get the notes' : 'Get the files'}
      </button>
    );
  }

  const byHand = (
    <>
      {steps.length > 0 && (
        <ol className="mt-4 list-decimal pl-5 space-y-1.5 text-ui-base text-text-primary max-w-[70ch]">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {action && <div className="mt-4 flex flex-wrap items-center gap-4">{action}</div>}
    </>
  );

  return (
    <div className="max-w-3xl space-y-6">
      <div role="group" aria-label="What do you have?" data-help="which-saber">
        <h3 className="text-ui-lg font-semibold text-text-primary mb-2">What do you have?</h3>
        <div className="flex flex-wrap gap-2">
          {[...(known === 'mine' ? [{ id: known, name: profile?.name ?? 'My saber' }] : []), ...ALL_SABERS].map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={saber === s.id}
              onClick={() => {
                setOtherWayFor(null);
                onPick(s.id);
              }}
              className={`min-h-11 px-4 py-2 rounded border text-ui-base transition-colors ${
                saber === s.id
                  ? 'border-accent bg-accent-dim text-text-primary'
                  : 'border-border-subtle bg-bg-surface text-text-secondary hover:text-text-primary hover:border-border-light'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {info && (
        <section aria-label={info.title} className="rounded-panel border border-border-light bg-bg-surface p-5">
          <p className="text-ui-sm text-text-secondary">
            {onOtherWay ? 'Another way' : way === 'find-out' ? 'Find out first' : 'Recommended'}
          </p>
          <h3 className="text-ui-lg font-semibold text-text-primary mb-1">{info.title}</h3>
          <p className="text-ui-base text-text-secondary max-w-[65ch]">{info.about}</p>
          {info.tested && (
            <p className="mt-2 text-ui-base text-text-primary">
              <span aria-hidden="true">{info.tested.yes ? '✓' : '⚠'}</span> {info.tested.text}
            </p>
          )}
          {(way === 'software' || way === 'xenopixel' || way === 'notes') && (
            <p className="mt-2 text-ui-base text-text-secondary">
              {queued
                ? `Holds the ${queued.length === 1 ? 'preset' : `${queued.length} presets`} on your list: ${queued.map((d) => d.presetName).join(', ')}.`
                : `Holds one preset: ${designs[0].presetName}.`}
              {way === 'software' && ' This replaces the presets now on the saber.'}
            </p>
          )}
          {(way === 'software' || way === 'xenopixel' || way === 'notes') && queued && <OpenDesignNote list={queued} />}
          {way === 'software' && !oneButton && !clash && (
            <NamesNote list={designs}>
              <button
                type="button"
                className="min-h-8 text-ui-sm font-medium text-accent underline underline-offset-4"
                onClick={() => {
                  rememberSaber(saber);
                  onOpen('export-card', 'proffie');
                }}
              >
                {WITH_NAMES}
              </button>
            </NamesNote>
          )}
          {buttonWarnings.map((text) => (
            <p key={text} role="note" className="mt-2 text-ui-base text-text-primary">
              <span aria-hidden="true">⚠</span> {text}
            </p>
          ))}
          <BoardClashNote chassisId={chassisId} onOther={onLeave} className="mt-3" />
          {oneButton && !clash && (
            <div className="mt-5 border-t border-border-subtle pt-5">
              <PutOnSaber designs={designs} onUse={() => rememberSaber(saber)} />
            </div>
          )}
          {!oneButton && byHand}
        </section>
      )}

      {oneButton && (
        <details>
          <summary data-help="export-by-hand" className="min-h-11 inline-flex items-center cursor-pointer text-ui-base text-text-primary underline underline-offset-4">
            Build it yourself instead
          </summary>
          {byHand}
        </details>
      )}

      <details className="group">
        <summary data-help="export-other" className="min-h-11 inline-flex items-center cursor-pointer text-ui-base text-text-primary underline underline-offset-4">
          Other ways
        </summary>
        <ul className="mt-1 divide-y divide-border-subtle border-y border-border-subtle">
          {onOtherWay && (
            <OtherWay
              name="Back to the recommended way"
              about="The way we suggest for this saber."
              onOpen={() => setOtherWayFor(null)}
            />
          )}
          {!onOtherWay && otherInfo && (
            <OtherWay
              name={otherInfo.title}
              about={`${otherInfo.about} ${otherInfo.tested?.text ?? ''}`}
              onOpen={() => setOtherWayFor(saber)}
            />
          )}
          <OtherWay
            name="Write or download SD card files"
            about="Every kind of saber, with all the options. Downloads work in any browser."
            onOpen={() => {
              if (way === 'sd-card' || way === 'software') rememberSaber(saber);
              onOpen('export-card');
            }}
          />
          {(!saber || other) && (
            <>
              <OtherWay
                name="See or paste the code"
                about="Read config.h, copy one style into your own file, or bring in a style you already have."
                onOpen={() => onOpen('generate-code')}
              />
              <OtherWay
                name="Install software from the browser"
                about="For a Proffieboard and a file you built yourself. It worked on one of our sabers in April. The newest version, which makes a backup first, still has to be tried on one."
                onOpen={() => onOpen('flash-board')}
              />
            </>
          )}
        </ul>
      </details>

      <Link
        href={guideHref('on-your-saber')}
        target="_blank"
        className="min-h-11 inline-flex items-center text-ui-base text-text-secondary underline underline-offset-4 hover:text-text-primary"
      >
        Guide: Put it on your saber
      </Link>
    </div>
  );
}

function OtherWay({ name, about, onOpen }: { name: string; about: string; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="w-full text-left px-1 py-3 hover:bg-bg-surface transition-colors">
        <span className="block text-ui-base font-medium text-text-primary">{name}</span>
        <span className="block text-ui-sm text-text-secondary">{about}</span>
      </button>
    </li>
  );
}
