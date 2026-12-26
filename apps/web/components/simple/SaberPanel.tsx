'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CardWriterModal } from '@/components/editor/CardWriterModal';
import { DeckEditor } from '@/components/editor/DeckEditor';
import { OpenDesignNote } from '@/components/editor/output/OpenDesignNote';
import { NO_NAMES, WHY_NO_NAMES, WITH_NAMES } from '@/components/editor/output/NamesNote';
import { BoardClashNote, useBoardClash } from '@/components/shared/BoardClashNote';
import { FitsYourSaber, useFit } from '@/components/shared/FitsYourSaber';
import { WhichSaber } from '@/components/shared/WhichSaber';
import { guideHref } from '@/components/guides/guides';
import { useModalDialog } from '@/hooks/useModalDialog';
import {
  buildSettingsFile,
  CARD_STEPS,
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
  type NamedDesign,
  type SaberId,
} from '@/lib/saberPaths';
import { toast } from '@/lib/toastManager';
import { mayDropDeck } from '@/lib/unsavedDeck';
import { useWholeDesign } from '@/lib/blades';
import { PutOnSaber } from '@/components/install/PutOnSaber';
import { useBuilder } from '@/stores/builderStore';
import { useEditorLevelStore } from '@/stores/editorLevelStore';
import { openSaberPage } from '@/stores/saberPageStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import styles from './SimpleEditor.module.css';
import { propChoice } from '@/lib/propFiles';
import { AddToQueueButton } from '@/components/editor/AddToQueueButton';
import { presets } from '@/components/shared/SaberList';
import { SaberListButton } from '@/components/shared/SaberListButton';
import { onList } from '@/lib/saberList';

const LIST_BUTTON = 'inline-flex min-h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border px-4';

interface SaberPanelProps {
  /** The saber chosen here; null follows the one already set up. It is only remembered once something is done for it. */
  picked: SaberId | null;
  onPick: (saber: SaberId) => void;
}

export function SaberPanel({ picked, onPick }: SaberPanelProps) {
  const config = useWholeDesign();
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const [open, setOpen] = useState<'card' | 'xenopixel' | 'proffie' | null>(null);
  const known = knownSaber(profile);
  const saber = picked ?? known;
  const setLevel = useEditorLevelStore((s) => s.setLevel);
  const canBuild = useBuilder(softwareBoard(saber, profile));
  const way = saber && recommendedWay(saber, profile, canBuild);
  const info = saber && way && describeWay(way, saber, profile, config, canBuild);
  const oneButton = way === 'software' && canBuild;
  /** For who would rather keep the software from the shop. Only on sabers known to read presets from the card. */
  const byCard = saber && oneButton && describeWay('sd-card', saber, profile, config);
  const design = openDesign(config);
  const listed = queuedDesigns(profile);
  const designs = listed ?? [design];
  const chassisId = chassisOf(saber, profile);
  const { clash } = useBoardClash(chassisId);
  const { verdict } = useFit();
  const fit = profile && saber === known && <FitsYourSaber />;
  /** What won't work has to be read first; that it fits can wait. */
  const doesntFit = verdict === 'no' || verdict === 'partly';

  const openAdvanced = () => {
    openSaberPage();
    setLevel('advanced');
  };

  const downloadConfig = () => {
    rememberSaber(saber);
    const file = buildSettingsFile(designs, propChoice(config));
    if (!file) {
      toast.error("This saber isn't fully set up. Open Advanced, then Put it on my saber, to finish it.");
      return;
    }
    downloadText(file, 'config.h');
    toast.success('config.h is downloaded. The Flash Guide shows what to do with it.');
  };

  return (
    <>
      <WhichSaber saber={saber} onPick={onPick} />
      {doesntFit && fit}
      {(way === 'sd-card' || way === 'software') && <BoardClashNote chassisId={chassisId} />}
      {info && way === 'sd-card' && (
        <Next title={info.title} about={info.about}>
          <button
            type="button"
            className={styles.go}
            onClick={() => {
              rememberSaber(saber);
              setOpen('card');
            }}
          >
            Open the SD card
          </button>
        </Next>
      )}
      {info && oneButton && (
        <div className={styles.install}>
          <p>{info.about} {info.tested?.text}</p>
          {listed && <OpenDesignNote list={listed} />}
          {clash === null && <PutOnSaber designs={designs} onUse={() => rememberSaber(saber)} />}
        </div>
      )}
      {byCard && byCard.tested?.yes && (
        <Next title="Rather keep the software from the shop?" about={`Then copy your blade to the SD card. ${byCard.about}`}>
          <button
            type="button"
            className={styles.textLink}
            onClick={() => {
              rememberSaber(saber);
              setOpen('card');
            }}
          >
            Open the SD card
          </button>
        </Next>
      )}
      {info && way === 'software' && !canBuild && (
        <Next
          title={info.title}
          about={`${info.about} ${info.tested?.text ?? ''} The settings file replaces the presets on your saber with ${listed ? `the ${presets(listed.length)} on your list` : 'this one blade'}, and looks for ${soundFolders(designs).length > 1 ? `their sounds in these folders: ${soundFolders(designs).join(', ')}` : `its sounds in a folder named ${soundFolders(designs)[0]}`}.`}
        >
          {/* No file for the wrong board: the note above asks which one it is first. */}
          <button type="button" className={styles.go} onClick={downloadConfig} disabled={clash !== null}>
            Download the file
          </button>
          <a className={styles.textLink} href={FLASH_GUIDE_URL} target="_blank" rel="noreferrer">
            Flash Guide
          </a>
          <Link className={styles.textLink} href={guideHref('update-mode')} target="_blank">
            Update mode (DFU)
          </Link>
        </Next>
      )}
      {way === 'software' && !canBuild && clash === null && designs.some((d) => d.spokenName) && (
        <Next title={NO_NAMES} about={WHY_NO_NAMES}>
          <button
            type="button"
            className={styles.textLink}
            onClick={() => {
              rememberSaber(saber);
              setOpen('proffie');
            }}
          >
            {WITH_NAMES}
          </button>
        </Next>
      )}
      {info && way === 'paste-config' && (
        <Next title={info.title} about={`${info.about} You can paste it in Advanced.`}>
          <button type="button" className={styles.go} onClick={openAdvanced}>
            Open Advanced
          </button>
        </Next>
      )}
      {info && way === 'xenopixel' && (
        <Next title={info.title} about={`${info.about} ${info.tested?.text ?? ''}`}>
          <button type="button" className={styles.go} onClick={() => setOpen('xenopixel')}>
            Get the files
          </button>
        </Next>
      )}
      {info && way === 'notes' && (
        <Next title={info.title} about={`${info.about} The download is in Advanced.`}>
          <button type="button" className={styles.go} onClick={openAdvanced}>
            Open Advanced
          </button>
        </Next>
      )}
      {info && way === 'find-out' && <Next title={info.title} about={info.about} />}
      {!doesntFit && fit}
      {info && way !== 'notes' && way !== 'find-out' && (
        <Next
          title={listed ? `${presets(listed.length)} for your saber` : 'Do you want more than one blade on your saber?'}
          about={
            !listed
              ? 'Put the ones you want on a list, and they go on your saber together. Without a list, only the open blade does.'
              : onList(listed, config)?.same
                ? 'The whole list goes on your saber, this blade included.'
                : 'The whole list goes on your saber. The blade you have open is not on it yet.'
          }
        >
          {/* The list belongs to the saber that was picked. */}
          <span className="contents" onClickCapture={() => rememberSaber(saber)}>
            <AddToQueueButton className={LIST_BUTTON} />
          </span>
          {listed && <SaberListButton className={`${LIST_BUTTON} border-border-light text-text-primary hover:border-accent`} />}
        </Next>
      )}

      <Link className={styles.textLink} href={guideHref('on-your-saber')} target="_blank">
        Guide: Put it on your saber
      </Link>

      {open === 'card' && <CardDialog listed={listed} onClose={() => setOpen(null)} />}
      <CardWriterModal
        isOpen={open === 'xenopixel' || open === 'proffie'}
        onClose={() => setOpen(null)}
        board={open === 'proffie' ? 'proffie' : 'xenopixel'}
        wholeList={listed !== null}
      />
    </>
  );
}

function Next({ title, about, children }: { title: string; about: string; children?: React.ReactNode }) {
  return (
    <div className={styles.next}>
      <div>
        <h3>{title}</h3>
        <p>{about}</p>
      </div>
      {children && <div className={styles.nextButtons}>{children}</div>}
    </div>
  );
}

/** Puts the open blade on one of the presets already on the card. */
function CardDialog({ listed, onClose: close }: { listed: NamedDesign[] | null; onClose: () => void }) {
  const onClose = () => {
    if (mayDropDeck()) close();
  };
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  const config = useWholeDesign();
  const setLevel = useEditorLevelStore((s) => s.setLevel);
  const canOpenCards = 'showDirectoryPicker' in window;
  return (
    <div className={styles.backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="card-title" className={`${styles.dialog} ${styles.wide}`}>
        <h2 id="card-title">Copy to your SD card</h2>
        {canOpenCards ? (
          <>
            <ol className={styles.steps}>
              {CARD_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className={styles.deck}>
              <DeckEditor designs={[{ name: config.name ?? 'My blade', config, fontName: '' }, ...(listed ?? []).map((d) => ({ name: d.presetName, config: d.config, fontName: d.fontName, spokenName: d.spokenName }))]} intro={null} canEditLook={false} />
            </div>
          </>
        ) : (
          <p>This browser can&apos;t write to SD cards. Save or share your blade, then open it in Chrome or Edge on a computer.</p>
        )}
        <div className={styles.buttons}>
          <button type="button" onClick={() => {
              if (!mayDropDeck()) return;
              openSaberPage();
              setLevel('advanced');
            }}>
            More options in Advanced
          </button>
          <button type="button" className={styles.quiet} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
