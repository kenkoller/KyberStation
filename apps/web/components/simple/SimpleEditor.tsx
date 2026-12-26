'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { guideHref } from '@/components/guides/guides';
import { PreviewErrorNotice } from '@/components/editor/PreviewErrorNotice';
import type { GalleryFilters } from '@/components/gallery/galleryAB.types';
import { preloadAdvanced } from '@/components/layout/lazyShells';
import { ViewMenu } from '@/components/layout/ViewMenu';
import { EditorLevelSwitch } from '@/components/shared/EditorLevelSwitch';
import { useOpened } from '@/components/shared/lazyPart';
import { SaberPanel, SaberWizard, ShareDialog } from '@/components/shared/lazyParts';
import { HelpSwitch } from '@/components/shared/HelpSwitch';
import { HistoryMenu } from '@/components/shared/HistoryMenu';
import { ThemeButton } from '@/components/shared/ThemeButton';
import type { useAudioEngine } from '@/hooks/useAudioEngine';
import { useBladeControls } from '@/hooks/useBladeControls';
import { useSoundSwitch } from '@/hooks/useSoundSwitch';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useNoTabBarGutter } from '@/hooks/useNoTabBarGutter';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { useWizardLink } from '@/hooks/useWizardLink';
import { showLight } from '@/lib/blade/light';
import { HiltMode, HiltModeButton } from '@/components/hilt/HiltMode';
import { BladeBar } from '@/components/editor/composition/BladeBar';
import { PhaseBar } from '@/components/editor/composition/PhaseBar';
import { PRESET_CODE } from '@/lib/liveCode';
import { advancedParts } from '@/lib/simple/design';
import { whenIdle } from '@/lib/whenIdle';
import { StageNotice } from '@/components/shared/StageNotice';
import { theWholeDesign } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { useEditorLevelStore } from '@/stores/editorLevelStore';
import { HelpHint } from './HelpHint';
import { ColorPanel, IgnitionPanel, LookPanel, ReactPanel } from './panels';
import { SaveDialog } from './SaveDialog';
import { SimpleActions, useDemoMotion } from './SimpleActions';
import { SimpleStage } from './SimpleStage';
import type { SaberId } from '@/lib/saberPaths';
import styles from './SimpleEditor.module.css';

const TABS = [
  { id: 'look', name: 'Pick a look', short: 'Look' },
  { id: 'color', name: 'Color', short: 'Color' },
  { id: 'ignition', name: 'On and off', short: 'On/off' },
  { id: 'reacts', name: 'How it reacts', short: 'Reacts' },
  { id: 'saber', name: 'Put it on my saber', short: 'My saber' },
] as const;
type TabId = (typeof TABS)[number]['id'];

/**
 * The editor for people who want a nice blade without learning the tool:
 * the blade, five small panels, and Save, Share and Undo. It edits the same
 * design as the advanced editor, so people can move between the two.
 */
export function SimpleEditor({ audio }: { audio: ReturnType<typeof useAudioEngine> }) {
  const router = useRouter();
  const { engineRef, toggle, trigger, release } = useBladeControls(audio);
  const sound = useSoundSwitch();
  const { canUndo, undo } = useUndoRedo();
  useNoTabBarGutter();

  const [tab, setTab] = useState<TabId>('look');
  // Kept here, so changing a color and coming back finds the same blades.
  const [gallery, setGallery] = useState<GalleryFilters | null>(null);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [wizard, setWizard] = useState(false);
  /** Kept here, so it survives a look at another tab. */
  const [pickedSaber, setPickedSaber] = useState<SaberId | null>(null);
  useWizardLink(() => setWizard(true));
  const wizardOpened = useOpened(wizard);
  useEffect(() => whenIdle(ShareDialog.preload), []);

  const config = useBladeStore((s) => s.config);
  const setLevel = useEditorLevelStore((s) => s.setLevel);
  const swing = useDemoMotion(toggle);

  useKeyboardShortcuts(
    useMemo(
      () => ({ toggle, triggerEffect: trigger, releaseEffect: release, engineRef, navigate: router.push, sectionKeys: false }),
      [toggle, trigger, release, engineRef, router],
    ),
  );

  /** Shows the ignition again, lighting the blade if it was off. */
  const replay = useCallback(() => {
    if (!useBladeStore.getState().isOn) toggle();
    else engineRef.current?.replayIgnition(theWholeDesign());
  }, [toggle, engineRef]);

  const clash = () => {
    if (!useBladeStore.getState().isOn) toggle();
    trigger('clash');
  };

  const tabsRef = useRef<HTMLDivElement>(null);
  const onTabKey = (e: KeyboardEvent) => {
    const at = TABS.findIndex((t) => t.id === tab);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + TABS.length) % TABS.length;
    setTab(TABS[next].id);
    tabsRef.current?.querySelectorAll('button')[next]?.focus();
  };

  // The accent follows the blade, lifted so a dark blade still shows.
  const accent = useMemo(() => {
    const lift = (v: number) => (v / 255) * 0.8 + 0.06;
    const { r, g, b } = config.baseColor;
    return `rgb(${showLight('eye', lift(r), lift(g), lift(b)).join(' ')})`;
  }, [config.baseColor]);

  const name = config.name || 'My blade';
  const advanced = advancedParts(config);
  const locked = advanced === 'code' && (tab === 'color' || tab === 'ignition' || tab === 'reacts');

  return (
    <div className={styles.editor} style={{ '--blade': accent } as CSSProperties}>
      <header className={styles.header}>
        <h1 className={styles.mark}>KyberStation</h1>
        <span className={styles.name}>{name}</span>
        <div className={styles.tools}>
          <ThemeButton />
          <HelpSwitch />
        </div>
        <div className={styles.undo}>
          <button type="button" disabled={!canUndo} onClick={undo}>
            Undo
          </button>
          <HistoryMenu className={styles.history}>
            <span className="sr-only">Reset, and all steps</span>
            <span aria-hidden="true">▾</span>
          </HistoryMenu>
        </div>
        <button type="button" title="Send this blade as a link or a file, or open one someone sent" data-help="share" onClick={() => setSharing(true)}>
          Share
        </button>
        <button type="button" className={styles.save} data-help="save" onClick={() => setSaving(true)}>
          Save
        </button>
        <button
          type="button"
          className={styles.toSaber}
          data-help="simple-saber"
          aria-label="Put it on my saber"
          aria-current={tab === 'saber' ? 'page' : undefined}
          title="Your blade, or a whole list, on your own saber"
          onPointerEnter={SaberPanel.preload}
          onFocus={SaberPanel.preload}
          onClick={() => {
            setTab('saber');
            tabsRef.current?.querySelector<HTMLElement>('#simple-tab-saber')?.focus();
          }}
        >
          <span className={styles.wideWords}>Put it on my saber</span>
          <span className={styles.fewWords}>My saber</span>
        </button>
        <EditorLevelSwitch className={styles.level} onIntent={preloadAdvanced} />
      </header>

      <main id="main-content" className={styles.stage}>
        <SimpleStage engineRef={engineRef} />
        <StageNotice className={styles.notice} />
        <div className={styles.hint}>
          <b>{name}</b>
          <span>Drag the blade to swing it</span>
          <HelpHint />
          <PreviewErrorNotice />
        </div>
        <div className={styles.view}>
          <button type="button" aria-pressed={sound.on} title={sound.title} onClick={sound.press}>
            {sound.label}
          </button>
          <ViewMenu simple className={styles.viewMenu} />
          <Link href={guideHref('first-blade')} target="_blank" data-help="guide">
            Guide
          </Link>
        </div>
        <HiltModeButton className={styles.hilt}>Use this phone as the hilt</HiltModeButton>
      </main>

      <SimpleActions engineRef={engineRef} toggle={toggle} trigger={trigger} release={release} />

      <div ref={tabsRef} className={styles.tabs} role="tablist" aria-label="Change your blade" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`simple-tab-${t.id}`}
            aria-controls="simple-panel"
            data-help={`simple-${t.id}`}
            aria-selected={tab === t.id}
            aria-label={t.name}
            tabIndex={tab === t.id ? 0 : -1}
            onPointerEnter={t.id === 'saber' ? SaberPanel.preload : undefined}
            onFocus={t.id === 'saber' ? SaberPanel.preload : undefined}
            onClick={() => setTab(t.id)}
          >
            <span className={styles.long}>{t.name}</span>
            <span className={styles.short}>{t.short}</span>
          </button>
        ))}
      </div>

      <div className={styles.below}>
      <div className={styles.blades}>{tab !== 'saber' && <BladeBar />}</div>
      <section
        key={tab}
        id="simple-panel"
        role="tabpanel"
        aria-labelledby={`simple-tab-${tab}`}
        className={`${styles.panel} ${tab === 'look' && !gallery ? styles.looks : tab === 'color' ? styles.colors : tab === 'saber' ? styles.saber : ''}`}
      >
        {advanced && tab !== 'look' && tab !== 'saber' && (
          <div className={styles.advanced}>
            <p>
              {advanced === 'code'
                ? config.importedSource === PRESET_CODE
                  ? 'This blade is written in code, so these choices would not change it. Pick another look to use them.'
                  : 'This blade runs its own code, so these choices would not change it. Pick another look to use them.'
                : 'This blade has advanced settings. They stay as they are here.'}
            </p>
            <button type="button" onClick={() => setLevel('advanced')}>
              Open Advanced
            </button>
          </div>
        )}
        {!locked && (tab === 'color' || tab === 'reacts') && <PhaseBar />}
        {tab === 'look' && <LookPanel replay={replay} gallery={gallery} onGallery={setGallery} />}
        {tab === 'color' && !locked && <ColorPanel />}
        {tab === 'ignition' && !locked && <IgnitionPanel replay={replay} />}
        {tab === 'reacts' && !locked && <ReactPanel swing={() => swing('Swing')} clash={clash} />}
        {tab === 'saber' && <SaberPanel picked={pickedSaber} onPick={setPickedSaber} />}
      </section>
      </div>

      <HiltMode engineRef={engineRef} toggle={toggle} trigger={trigger} release={release} audio={{ muted: !sound.on, toggleMute: sound.press }} />
      {sound.dialog}
      {sharing && <ShareDialog onClose={() => setSharing(false)} />}
      {saving && <SaveDialog onClose={() => setSaving(false)} />}
      {wizardOpened && <SaberWizard open={wizard} onClose={() => setWizard(false)} />}
    </div>
  );
}
