'use client';

// One button from the list to the saber: connect it, look over the sounds, and
// put everything on. The work itself is in stores/installStore.ts; both editors
// show this page.

import { useEffect, useId, useState, type ReactNode } from 'react';
import { PROFFIEBOARD_SETUP_URL } from '@/components/guides/guides';
import { propChoice } from '@/lib/propFiles';
import { soundsFor } from '@/lib/install/sounds';
import { useWholeDesign } from '@/lib/blades';
import { lastSaberBackup } from '@/lib/fontDB';
import { setSoundsOnCard } from '@/lib/saberList';
import { buildSettingsFile, downloadText, type NamedDesign } from '@/lib/saberPaths';
import { splitNameFolder } from '@/lib/spokenNames';
import { defaultTapThreshold } from '@/lib/tapSensitivity';
import { getSerial, getWebUsb } from '@/lib/webusb';
import { saberWithSoftware, useInstallStore, type InstallStep, type InstallTrouble } from '@/stores/installStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

const GO = 'min-h-12 rounded-lg bg-accent px-6 py-2 text-ui-base font-semibold text-bg-deep transition-colors hover:bg-accent/90 disabled:opacity-40';
const PLAIN = 'min-h-11 rounded-lg border border-border-light px-4 py-2 text-ui-base text-text-primary transition-colors hover:border-accent disabled:opacity-40';
const LINK = 'inline-flex min-h-11 items-center text-ui-base text-accent underline underline-offset-4';

const PROFFIEOS_SOURCE = 'https://github.com/profezzorn/ProffieOS/tree/v7.12';

const TAPS = [
  { name: 'Light', about: 'A soft tap is enough', force: 1.5 },
  { name: 'Normal', about: 'A clear tap', force: 2 },
  { name: 'Firm', about: 'For dueling', force: 3 },
] as const;

const STEPS: Record<InstallStep, string> = {
  download: 'Get ready to build',
  build: 'Make the software',
  names: 'Put the spoken names on its card',
  'update-mode': 'Switch your saber to update mode',
  backup: 'Copy the software it has now',
  write: 'Put the new software on it',
  check: 'Start your saber',
};

/** What the step in progress is doing, in more words. */
const NOW: Record<InstallStep, string> = {
  download: 'Only the first time: a download of about 25 MB. It stays in this browser after that.',
  build: 'Your browser does this by itself. It takes about 20 seconds, and longer on an older computer or with many presets.',
  names: 'They go over the cable. Leave it in.',
  'update-mode': 'Your saber goes dark and silent for a moment. That is normal.',
  backup: 'So you can always go back. The copy is kept here and goes to your downloads. Leave the cable in.',
  write: 'Leave the cable in and keep this page open.',
  check: 'It starts by itself, and we ask it which software it runs.',
};

const HOW_TO_EJECT =
  'On a Mac, press the eject arrow next to it in the Finder. On Windows, right-click it and choose Eject.';

const UNSENT = {
  full: "They don't fit on its card. Take something off it, then send them again.",
  lost: 'Your saber stopped answering. Unplug the cable, turn the saber off and on, plug it in again and send them once more.',
};

export interface PutOnSaberProps {
  /** The saber's list, or the open design. */
  designs: readonly (NamedDesign & { id?: string })[];
  /** Makes the saber chosen on this page the one in use, before anything is asked of it. */
  onUse: () => void;
}

export function PutOnSaber({ designs, onUse }: PutOnSaberProps) {
  const { state, saber, hint, look, connect, startInUpdateMode, install, sendNames, openCard, putBack, choose, goOn, stop } = useInstallStore();
  const config = useWholeDesign();
  const editMode = useUIStore((s) => s.editMode);
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const switchProfile = useSaberProfileStore((s) => s.switchProfile);
  /** The saved saber on the cable, when its software came from here. */
  const itself = useSaberProfileStore((s) => saberWithSoftware(s.profiles, saber?.mode === 'on' ? saber.facts.installed : null));
  const id = useId();
  /** For the open design, which has no list to keep it in. */
  const [ownSound, setOwnSound] = useState<string | null>(null);
  /** Null until the list of sounds was opened or closed by hand. */
  const [soundsOpen, setSoundsOpen] = useState<boolean | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);

  const facts = saber?.facts;
  const cardInUse = saber?.mode === 'on' && facts?.sounds === null;
  const onCard = facts?.sounds ?? profile?.onItsCard?.sounds ?? [];
  const wanted = designs.map((d) => ({ ...d, fontName: ownSound && !d.id ? ownSound : splitNameFolder(d.fontName).font }));
  const sounds = soundsFor(wanted, onCard);
  const ready = wanted.map((d, i) => ({ ...d, fontName: sounds[i]! }));
  /** How many presets get another sound, because the one they ask for isn't on the card. */
  const swapped = ready.filter((d, i) => d.fontName.toLowerCase() !== wanted[i]!.fontName.split(';')[0]!.trim().toLowerCase()).length;
  const spoken = designs.some((d) => d.spokenName);
  const what = designs.length === 1 ? designs[0]!.presetName : `${designs.length} presets`;
  const { at } = state;

  // A saber that was chosen before is found without asking, now and when it is plugged in.
  useEffect(() => {
    void look();
    const again = () => void look();
    const buses = [getSerial(), getWebUsb() as unknown as EventTarget | undefined].filter((b) => b?.addEventListener);
    for (const bus of buses) {
      bus!.addEventListener('connect', again);
      bus!.addEventListener('disconnect', again);
    }
    document.addEventListener('visibilitychange', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      for (const bus of buses) {
        bus!.removeEventListener('connect', again);
        bus!.removeEventListener('disconnect', again);
      }
    };
  }, [look]);

  // The saber can read its card as soon as the computer lets go of it.
  const waitForCard = cardInUse && at === 'idle';
  useEffect(() => {
    if (!waitForCard) return;
    const timer = setInterval(() => void look(), 2500);
    return () => clearInterval(timer);
  }, [waitForCard, look]);

  useEffect(() => {
    void lastSaberBackup().then((copy) => setCanGoBack(copy !== null), () => undefined);
  }, [at]);

  const makeFile = (list: readonly NamedDesign[]) =>
    buildSettingsFile(list, { editMode, foldersOnCard: onCard, ...propChoice(config) });

  const start = () => {
    onUse();
    // So the list shows what is on the saber, and the next time starts there.
    if (onCard.length > 0) setSoundsOnCard(new Map(ready.flatMap((d) => (d.id ? [[d.id, d.fontName] as const] : []))));
    void install({ designs: ready, makeFile });
  };

  if (!getSerial() || !getWebUsb()) {
    return (
      <Box>
        <p role="note" className="text-ui-base text-text-primary">
          This browser can&apos;t talk to a saber. Save or share your blade, then open it in Chrome or Edge on a computer.
        </p>
      </Box>
    );
  }

  if (at === 'working') {
    const { steps } = state;
    const here = steps.indexOf(state.step);
    return (
      <Box>
        <ol className="space-y-2" aria-label="Putting it on your saber">
          {steps.map((step, i) => (
            <li key={step} aria-current={i === here ? 'step' : undefined}
              className={`flex gap-3 text-ui-base ${i === here ? 'font-semibold text-text-primary' : i < here ? 'text-text-secondary' : 'text-text-muted'}`}>
              <span aria-hidden="true" className="w-5 shrink-0 text-center">{i < here ? '✓' : i === here ? '▸' : '○'}</span>
              {STEPS[step]}
              {i < here && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
        <Bar label={STEPS[state.step]} part={state.part} />
        <p role="status" className="text-ui-base text-text-secondary">{NOW[state.step]}</p>
        {(state.step === 'download' || state.step === 'build') && (
          <Row>
            <button type="button" className={PLAIN} data-help="install-stop" onClick={stop}>Stop</button>
          </Row>
        )}
      </Box>
    );
  }

  if (at === 'choose') {
    return (
      <Box title="Choose your saber once more">
        <p className="max-w-[62ch] text-ui-base text-text-secondary">
          Your saber has switched to update mode, and has another name there. It is dark and silent now, and that is right.
          Your browser asks for it only this time.
        </p>
        <ol className="max-w-[62ch] list-decimal space-y-1 pl-5 text-ui-base text-text-primary">
          <li>Press the button below. A small window opens at the top of your browser.</li>
          <li>Click <strong>STM32 BOOTLOADER</strong> in it. It can take a few seconds to show up.</li>
          <li>Click <strong>Connect</strong> in the same window.</li>
        </ol>
        <Row>
          <button type="button" className={GO} data-help="install-choose" onClick={() => void choose()}>Choose STM32 BOOTLOADER</button>
          <button type="button" className={PLAIN} data-help="install-stop" onClick={stop}>Stop</button>
        </Row>
        <Hint text={hint} />
      </Box>
    );
  }

  if (at === 'eject') {
    return (
      <Box title="First, eject the card on this computer">
        <p role="status" className="max-w-[62ch] text-ui-base text-text-secondary">
          The card in your saber is open here as a drive, often called NO NAME. {HOW_TO_EJECT} Leave the cable in and the
          card in the saber. The rest then goes by itself.{' '}
          {!facts?.cable && 'With the new software you won’t have to do this again.'}
        </p>
        <Row>
          <button type="button" className={PLAIN} data-help="install-stop" onClick={stop}>Stop</button>
          <button type="button" className={PLAIN} data-help="install-go-on" onClick={goOn}>Go on without ejecting</button>
        </Row>
      </Box>
    );
  }

  if (at === 'card') {
    return (
      <Box title="Its card opens on this computer now">
        <p role="status" className="max-w-[62ch] text-ui-base text-text-secondary">
          It shows up as a drive, often called NO NAME. That can take a minute. Copy your sound folders to it, straight onto
          the drive and not into another folder.
        </p>
        <p className="max-w-[62ch] text-ui-base text-text-primary">
          Then eject it. {HOW_TO_EJECT} This page notices, and your sounds appear here.
        </p>
        <Row>
          <button type="button" className={PLAIN} data-help="install-no-drive" onClick={stop}>No drive shows up</button>
        </Row>
      </Box>
    );
  }

  if (at === 'power') {
    return (
      <Box title="The software is on it. Now start your saber">
        <ol className="max-w-[62ch] list-decimal space-y-1 pl-5 text-ui-base text-text-primary">
          <li>Unplug the USB cable.</li>
          <li>Turn the saber&apos;s power off, wait a second, and turn it on again.</li>
          <li>Plug the cable back in.</li>
        </ol>
        <p className="max-w-[62ch] text-ui-base text-text-secondary">
          Then we ask it which software it runs. If nothing happens here after that, press the button and pick your saber.
        </p>
        <Row>
          <button type="button" className={GO} data-help="install-find" onClick={() => void choose()}>Find my saber</button>
          <button type="button" className={PLAIN} data-help="install-stop" onClick={stop}>Skip the check</button>
        </Row>
        <Hint text={hint} />
      </Box>
    );
  }

  if (at === 'done') {
    return (
      <Box title={state.what === 'put-back' ? 'Your saber has its old software back' : `Your saber has ${designs.length === 1 ? what : `your ${what}`}`} good>
        <p role="status" className="max-w-[62ch] text-ui-base text-text-secondary">
          {state.what === 'already' ? 'It had exactly this already. ' : 'It told us so itself. '}
          {!state.unsent && 'Unplug the cable and press the ignite button.'}
          {state.what === 'put-back' && ' If its card shows up as a drive here, eject that first.'}
        </p>
        {state.unsent && (
          <div role="alert" className="max-w-[62ch] space-y-2 rounded-lg border border-border-light bg-bg-surface p-4 text-ui-base">
            <p className="font-semibold text-text-primary">The spoken names are not on it yet</p>
            <p className="text-text-secondary">
              {UNSENT[state.unsent]} Until then your saber says “font directory not found” when you switch presets.
            </p>
          </div>
        )}
        {state.note && <p className="max-w-[62ch] text-ui-base text-text-secondary">{state.note}</p>}
        <Row>
          {state.unsent && <button type="button" className={GO} data-help="install-names" onClick={() => void sendNames()}>Send the names again</button>}
          <button type="button" className={PLAIN} data-help="install-again" onClick={stop}>Change something</button>
        </Row>
      </Box>
    );
  }

  const tapNow = profile?.tapThresholdG ?? defaultTapThreshold(profile?.hardwareProfileId, profile?.customPasteConfig);

  return (
    <Box>
      {at === 'trouble' && <TroubleNote {...state.trouble} />}
      {!saber ? (
        <>
          <p className="max-w-[62ch] text-ui-base text-text-primary">
            Plug your saber into this computer with a USB cable that carries data, and turn its power on.
          </p>
          <p className="max-w-[62ch] text-ui-base text-text-secondary">
            Leave it on as you always do. You don&apos;t need DFU mode or the small buttons on its board: this page switches
            it over when it is time.
          </p>
          <Row>
            <button type="button" className={GO} data-help="install-connect" disabled={at === 'connecting'}
              onClick={() => {
                onUse();
                void connect();
              }}>
              {at === 'connecting' ? 'Talking to your saber…' : 'Connect my saber'}
            </button>
          </Row>
          <Hint text={at === 'connecting' ? 'We ask it which sounds are on its card. A full card takes about 10 seconds.' : hint} />
          <details>
            <summary data-help="install-dark" className={`cursor-pointer ${LINK}`}>It isn&apos;t in the list, or it is dark and silent</summary>
            <p className="max-w-[62ch] pb-2 text-ui-base text-text-secondary">
              Try another cable first: many only charge. A saber that is plugged in but dark and silent may be in update mode
              already, and then we can go straight on.
            </p>
            <button type="button" className={PLAIN} data-help="install-dark"
              onClick={() => {
                onUse();
                startInUpdateMode();
              }}>
              It is in update mode
            </button>
          </details>
        </>
      ) : (
        <>
          <p className="text-ui-base text-text-primary">
            <span aria-hidden="true" style={{ color: 'rgb(var(--status-ok))' }}>✓</span>{' '}
            {saber.mode !== 'on'
              ? 'Your saber is in update mode. To use it as it was, unplug it and turn its power off and on.'
              : itself && itself.id === profile?.id
                ? `${itself.name} is connected, with what you put on it before.`
                : 'Your saber is connected.'}
          </p>
          {itself && itself.id !== profile?.id && (
            <div role="note" className="flex flex-wrap items-center gap-3 rounded-lg border border-border-light bg-bg-surface p-4">
              <p className="min-w-0 max-w-[62ch] flex-1 text-ui-base text-text-primary">
                This is <strong>{itself.name}</strong>, and you have {profile ? <strong>{profile.name}</strong> : 'another saber'} open. Each saber has its own list and its own wiring.
              </p>
              <button type="button" className={PLAIN} data-help="install-switch" onClick={() => switchProfile(itself.id)}>
                Use {itself.name}
              </button>
            </div>
          )}

          <Part title={designs.length === 1 ? 'Its sounds' : 'The sounds of each preset'}>
            {onCard.length > 0 ? (
              <details open={soundsOpen ?? swapped > 0} onToggle={(e) => e.currentTarget.open !== (soundsOpen ?? swapped > 0) && setSoundsOpen(e.currentTarget.open)}>
                <summary data-help="install-sounds" className="cursor-pointer py-2.5 text-ui-base text-text-primary">
                  {swapped === 0
                    ? `${designs.length === 1 ? 'They are' : 'All of them are'} on its card.`
                    : `${swapped === 1 ? 'One is' : `${swapped} are`} not on its card, so we picked another. Change it here if you like.`}
                  {swapped === 0 && <span className="ml-2 text-accent underline underline-offset-4">Change</span>}
                </summary>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-x-6 gap-y-2 pt-2">
                {ready.map((d, i) => (
                  <li key={d.id ?? i} className="flex items-center gap-3">
                    <label htmlFor={`${id}-${i}`} className="min-w-0 flex-1 truncate text-ui-base text-text-primary" title={d.presetName}>{d.presetName}</label>
                    <select id={`${id}-${i}`} data-help="install-sound" value={d.fontName}
                      onChange={(e) => {
                        setSoundsOpen(true);
                        if (d.id) setSoundsOnCard(new Map([[d.id, e.target.value]]));
                        else setOwnSound(e.target.value);
                      }}
                      className="min-h-11 w-44 rounded-lg border border-border-light bg-bg-deep px-3 text-ui-base text-text-primary">
                      {onCard.map((folder) => <option key={folder}>{folder}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
              </details>
            ) : (
              <p role="status" className="max-w-[62ch] text-ui-base text-text-secondary">
                {cardInUse
                  ? "Your computer has the saber's card open, so the saber can't tell which sounds are on it. Eject the card on this computer. It stays in the saber, and your sounds appear here."
                  : saber.mode === 'on'
                    ? 'There are no sounds on its card. Copy a sound font to it, or your saber lights up without sound.'
                    : `In update mode it can't tell which sounds are on its card. It will look for ${ready.length === 1 ? 'a folder' : 'folders'} named ${ready.map((d) => d.fontName).join(', ')}.`}
              </p>
            )}
            {saber.mode === 'on' && saber.facts.cable && (
              <button type="button" className={LINK} data-help="install-card" onClick={() => void openCard()}>
                Open its card on this computer
              </button>
            )}
          </Part>

          <Part title="How hard you have to tap for a clash">
            <div role="group" aria-label="How hard you have to tap for a clash" className="flex flex-wrap gap-2" data-help="install-tap">
              {TAPS.map(({ name, about, force }) => (
                <button key={name} type="button" aria-pressed={tapNow === force} disabled={!profile}
                  onClick={() => profile && updateProfile(profile.id, { tapThresholdG: force })}
                  className={`min-h-11 rounded-lg border px-4 py-2 text-left transition-colors ${tapNow === force ? 'border-accent bg-accent-dim' : 'border-border-light hover:border-accent'}`}>
                  <span className="block text-ui-base font-medium text-text-primary">{name}</span>
                  <span className="block text-ui-sm text-text-secondary">{about}</span>
                </button>
              ))}
            </div>
          </Part>

          <div className="space-y-2 border-t border-border-subtle pt-4">
            <button type="button" className={GO} data-help="install-go" disabled={cardInUse && onCard.length === 0} onClick={start}>
              {at === 'trouble' ? 'Try again' : `Put ${what} on my saber`}
            </button>
            <p className="max-w-[62ch] text-ui-sm text-text-secondary">
              Takes a minute or two, and replaces the presets on your saber now.
              {spoken && ' The spoken names go along.'}
              {!canGoBack && ' First we copy its old software, so you can always go back.'}
            </p>
            {!canGoBack && /Windows/.test(navigator.userAgent) && (
              <p role="note" className="max-w-[62ch] text-ui-base text-text-primary">
                Windows needs a driver before the first time. Run proffie-dfu-setup from the{' '}
                <a href={PROFFIEBOARD_SETUP_URL} target="_blank" rel="noreferrer" className="text-accent underline">Proffieboard setup page</a>, then come back here.
              </p>
            )}
            <Hint text={hint} />
          </div>
        </>
      )}

      {saber && (
        <details>
          <summary data-help="install-more" className={`cursor-pointer ${LINK}`}>More</summary>
          <div className="space-y-3 pb-2">
            {canGoBack && (
              <Row>
                <button type="button" className={PLAIN} data-help="install-back" onClick={() => void putBack()}>Put the old software back</button>
                <span className="text-ui-sm text-text-secondary">What was on this saber before the first time you did this.</span>
              </Row>
            )}
            <Row>
              <button type="button" className={PLAIN} data-help="install-settings"
                onClick={() => {
                  onUse();
                  const file = makeFile(ready);
                  if (file) downloadText(file, 'config.h');
                }}>
                Download config.h
              </button>
              <span className="text-ui-sm text-text-secondary">
                The settings of your saber. With them we build{' '}
                <a href={PROFFIEOS_SOURCE} target="_blank" rel="noreferrer" title="Its source code on GitHub" className="text-accent underline">ProffieOS 7.12</a>, free software
                by Fredrik Hübinette and others.
              </span>
            </Row>
          </div>
        </details>
      )}
    </Box>
  );
}

// ─── Pieces ───

function Box({ title, good, children }: { title?: string; good?: boolean; children: ReactNode }) {
  return (
    <div data-testid="put-on-saber" className="relative w-full max-w-3xl space-y-4">
      {title && (
        <h4 className="text-ui-lg font-semibold text-text-primary">
          {good && <span aria-hidden="true" style={{ color: 'rgb(var(--status-ok))' }}>✓ </span>}
          {title}
        </h4>
      )}
      {children}
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-ui-base font-semibold text-text-primary">{title}</h4>
      {children}
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-3">{children}</div>;

const Hint = ({ text }: { text: string | null }) => (
  <p role="status" className={text ? 'max-w-[62ch] text-ui-base text-text-primary' : 'sr-only'}>{text}</p>
);

function Bar({ label, part }: { label: string; part: number | null }) {
  const percent = part === null ? null : Math.round(part * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}
      className="h-2 overflow-hidden rounded-full bg-bg-deep">
      <div className={`h-full bg-accent ${percent === null ? 'w-1/3 motion-safe:animate-pulse' : 'transition-all duration-150 ease-out'}`}
        style={percent === null ? undefined : { width: `${percent}%` }} />
    </div>
  );
}

function TroubleNote({ title, text, lines }: InstallTrouble) {
  return (
    <div role="alert" className="space-y-1 rounded-lg border border-border-light bg-bg-surface p-4">
      <p className="text-ui-base font-semibold text-text-primary">
        <span aria-hidden="true" style={{ color: 'rgb(var(--status-error))' }}>✕</span> {title}
      </p>
      <p className="max-w-[62ch] text-ui-base text-text-secondary">{text}</p>
      {lines && lines.length > 0 && (
        <details>
          <summary data-help="install-lines" className="min-h-8 cursor-pointer text-ui-sm text-text-secondary underline">What the builder said</summary>
          <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-ui-xs text-text-secondary">{lines.join('\n')}</pre>
        </details>
      )}
    </div>
  );
}
