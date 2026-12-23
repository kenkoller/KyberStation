'use client';

import { useMemo, useState } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { byId } from '@kyberstation/hardware-profiles';
import { CardWriterModal } from '@/components/editor/CardWriterModal';
import { DeckEditor } from '@/components/editor/DeckEditor';
import { useModalDialog } from '@/hooks/useModalDialog';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { customizedKnobs, getDeliverability, humanizeKnob } from '@/lib/deliverability';
import { toast } from '@/lib/toastManager';
import { useBladeStore } from '@/stores/bladeStore';
import { useEditorLevelStore } from '@/stores/editorLevelStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { Choice, Group } from './parts';
import styles from './SimpleEditor.module.css';

const FLASH_GUIDE_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md';

type SaberId = 'mine' | '89sabers-v3.9-bt' | '89sabers-v3.9' | 'stock-proffieboard-v3' | 'xenopixel' | 'unsure';

const SABERS: ReadonlyArray<{ id: SaberId; name: string }> = [
  { id: '89sabers-v3.9-bt', name: '89sabers V3.9-BT' },
  { id: '89sabers-v3.9', name: '89sabers V3.9' },
  { id: 'stock-proffieboard-v3', name: 'Another Proffieboard' },
  { id: 'xenopixel', name: 'Xenopixel' },
  { id: 'unsure', name: "I'm not sure" },
];

/** The saber already set up, as a choice of this list. */
function knownSaber(profile: SaberProfile | undefined): SaberId | null {
  const id = profile?.hardwareProfileId;
  if (!id) return null;
  return SABERS.some((s) => s.id === id) ? (id as SaberId) : 'mine';
}

const fontFolder = (name: string | undefined) => (name ?? '').replace(/[^\w]+/g, '_').toLowerCase() || 'my_blade';

function downloadText(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** What this design loses when it is copied to the card instead of compiled. */
function leftBehind(config: BladeConfig): string[] {
  const used = customizedKnobs(config);
  return getDeliverability(config, 'proffie_runtime', { runtimeUseAdvancedVerb: true })
    .knobs.filter((k) => k.capability === 'dropped-silently' && used.has(k.knob))
    .map((k) => humanizeKnob(k.knob));
}

export function SaberPanel() {
  const config = useBladeStore((s) => s.config);
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const [picked, setPicked] = useState<SaberId | null>(null);
  const [open, setOpen] = useState<'card' | 'xenopixel' | null>(null);
  const known = knownSaber(profile);
  const saber = picked ?? known;
  const lost = useMemo(() => (saber === '89sabers-v3.9-bt' ? leftBehind(config) : []), [saber, config]);

  const remember = () => {
    const hardware = saber && saber !== 'mine' ? byId(saber) : undefined;
    if (hardware && profile?.hardwareProfileId !== hardware.id) {
      useSaberProfileStore.getState().assignChassis(hardware.id, `${hardware.vendor} ${hardware.model}`);
    }
  };

  const downloadConfig = () => {
    remember();
    const active = useSaberProfileStore.getState().getActiveProfile();
    const file = buildChassisConfigFile(
      {
        hardwareProfileId: active?.hardwareProfileId,
        customPasteConfig: active?.customPasteConfig,
        tapThresholdG: active?.tapThresholdG,
        gestureDefines: config.gestureDefines as string[] | undefined,
      },
      [configPreset(config, { fontName: fontFolder(config.name), presetName: config.name ?? 'My blade' })],
    );
    if (!file) {
      toast.error("This saber isn't fully set up. Open Advanced, then Output, to finish it.");
      return;
    }
    downloadText(file, 'config.h');
    toast.success('config.h is downloaded. The guide shows what to do with it.');
  };

  const guide = (
    <a className={styles.textLink} href={FLASH_GUIDE_URL} target="_blank" rel="noreferrer">
      Read the guide
    </a>
  );
  const settingsFile = (about: string) => (
    <Next
      title="Download a settings file"
      about={`${about} The file replaces the presets on your saber with this one blade, and looks for its sounds in a folder named ${fontFolder(config.name)}.`}
    >
      <button type="button" className={styles.go} onClick={downloadConfig}>
        Download the file
      </button>
      {guide}
    </Next>
  );

  return (
    <>
      <Group title="Which saber do you have?">
        {known === 'mine' && (
          <Choice name={profile?.name ?? 'My saber'} selected={saber === 'mine'} onPick={() => setPicked('mine')} />
        )}
        {SABERS.map((s) => (
          <Choice key={s.id} name={s.name} selected={saber === s.id} onPick={() => setPicked(s.id)} />
        ))}
      </Group>

      {saber === '89sabers-v3.9-bt' && (
        <Next
          title="Copy your blade to the SD card"
          about={
            'Your saber keeps its own software and its other presets. ' +
            (lost.length > 0
              ? `This way can't carry everything over. It leaves out: ${lost.join(', ')}.`
              : 'Animations come out a little simpler than here.')
          }
        >
          <button
            type="button"
            className={styles.go}
            onClick={() => {
              remember();
              setOpen('card');
            }}
          >
            Open the SD card
          </button>
        </Next>
      )}
      {saber === '89sabers-v3.9' &&
        settingsFile('This saber needs new software to show your blade. You build it with the free Arduino app, after making a backup. We have tested this on one V3.9.')}
      {saber === 'stock-proffieboard-v3' &&
        settingsFile('This file is for a plain Proffieboard V3, built with the free Arduino app. We have not tested it on one yet. If a shop built your saber, it needs that shop’s own settings: open Advanced to paste them.')}
      {saber === 'mine' && settingsFile('Made for the saber you set up in Advanced.')}
      {saber === 'xenopixel' && (
        <Next
          title="Download files for the SD card"
          about="The blade color and speed carry over. Looks and ignitions become the closest ones Xenopixel has, and other colors stay as they are on your saber."
        >
          <button type="button" className={styles.go} onClick={() => setOpen('xenopixel')}>
            Get the files
          </button>
        </Next>
      )}
      {saber === 'unsure' && (
        <Next
          title="Look at the page where you bought it"
          about="It usually names the electronics, often as “board” or “core”. If it says Proffie or Xenopixel, choose that here. KyberStation can't make files for other electronics yet, but you can still design, save and share."
        />
      )}

      {open === 'card' && <CardDialog onClose={() => setOpen(null)} />}
      <CardWriterModal isOpen={open === 'xenopixel'} onClose={() => setOpen(null)} board="xenopixel" />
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
function CardDialog({ onClose }: { onClose: () => void }) {
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  const config = useBladeStore((s) => s.config);
  const setLevel = useEditorLevelStore((s) => s.setLevel);
  const canOpenCards = 'showDirectoryPicker' in window;
  return (
    <div className={styles.backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="card-title" className={`${styles.dialog} ${styles.wide}`}>
        <h2 id="card-title">Copy to your SD card</h2>
        {canOpenCards ? (
          <>
            <ol className={styles.steps}>
              <li>Turn the saber off, take out its SD card and put it in this computer.</li>
              <li>Press Open card and choose the card itself, not a folder on it.</li>
              <li>Press Use design next to the preset you want to change, or add your blade as a new one.</li>
              <li>Press Save deck to card. The old files are backed up on the card first.</li>
            </ol>
            <div className={styles.deck}>
              <DeckEditor designs={[{ name: config.name ?? 'My blade', config, fontName: '' }]} intro={null} />
            </div>
          </>
        ) : (
          <p>This browser can&apos;t write to SD cards. Save or share your blade, then open it in Chrome or Edge on a computer.</p>
        )}
        <div className={styles.buttons}>
          <button type="button" onClick={() => setLevel('advanced')}>
            More options in Advanced
          </button>
          <button type="button" className={styles.go} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
