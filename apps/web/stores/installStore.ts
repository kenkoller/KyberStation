// Putting the list on the saber, from the design to a running saber: build the
// software, switch the saber to update mode, copy what is on it, write, ask the
// saber whether it runs the new software, and send the spoken names to its card.
//
// It lives in a store, so it goes on when its page is closed, and the page
// shows where it is when it is opened again.

import { create } from 'zustand';
import { withCable } from '@kyberstation/codegen';
import { lastSaberBackup, loadSaberBackup, saveSaberBackup } from '@/lib/fontDB';
import { BuildProblem, buildSoftware, buildTimes, getReadyToBuild, type BuildTrouble } from '@/lib/install/builder';
import { cardShared, CardProblem, putOnCard, shareCard, type CardFile } from '@/lib/install/cable';
import { askCardInUse, askSaber, askVersion, openTalk, type SaberFacts, type SaberTalk } from '@/lib/install/saberTalk';
import { aboutLeftOut, namesForCard } from '@/lib/namesForCard';
import { knownSaber, softwareBoard, type NamedDesign } from '@/lib/saberPaths';
import { saveFile } from '@/lib/saveFile';
import { splitNameFolder } from '@/lib/spokenNames';
import {
  chooseDfuDevice,
  chooseSaber,
  DfuSeFlasher,
  disconnectProffieboardDfu,
  flashBytesOfBoard,
  inspectFirmwareImage,
  knownDfuDevice,
  knownSaberPort,
  openProffieboardDfu,
  restartInUpdateMode,
  type ConnectedProffieboard,
  type SerialPort,
} from '@/lib/webusb';
import { useSaberProfileStore, type OnItsCard, type SaberProfile } from './saberProfileStore';
import { useWebusbStore } from './webusbStore';

/** `download`: what the browser needs to build, the first time. `names`: the spoken ones, onto the card. */
export type InstallStep = 'download' | 'build' | 'names' | 'update-mode' | 'backup' | 'write' | 'check';

export interface InstallTrouble {
  title: string;
  text: string;
  /** What the compiler said, for who wants to know. */
  lines?: readonly string[];
}

export type InstallState =
  | { at: 'idle' }
  | { at: 'connecting' }
  | { at: 'working'; /** All of them, in order. */ steps: readonly InstallStep[]; step: InstallStep; part: number | null }
  /** The computer has to let go of the card before the saber restarts. Only with software that isn't ours. */
  | { at: 'eject' }
  /** The card is open on the computer as a drive, because somebody asked for it. */
  | { at: 'card' }
  /** The browser only shows its window for a saber in update mode after a click. */
  | { at: 'choose' }
  /** Written, but the saber didn't come back by itself. */
  | { at: 'power' }
  | {
      at: 'done';
      what: 'installed' | 'already' | 'put-back';
      /** Why the spoken names aren't on the card. Without them the saber complains at every preset. */
      unsent?: 'full' | 'lost';
      /** About names that had to stay behind. */
      note?: string;
    }
  | { at: 'trouble'; trouble: InstallTrouble; /** It has no complete software now. */ dark: boolean };

/** The saber on the cable. In update mode it can't answer questions. */
export type SaberHere = { mode: 'on'; facts: SaberFacts } | { mode: 'update'; /** What it said before. */ facts?: SaberFacts };

export interface InstallJob {
  /** With the sound folder each one gets, as it is called on the card. */
  designs: readonly NamedDesign[];
  makeFile: (designs: readonly NamedDesign[]) => string | null;
}

interface InstallStore {
  state: InstallState;
  /** What to say under the buttons. */
  hint: string | null;
  saber: SaberHere | null;
  /** Looks for a saber that was chosen before. Asks nothing. */
  look: () => Promise<void>;
  /** From a click: asks which saber. */
  connect: () => Promise<void>;
  /** For a saber that is in update mode already, or doesn't start. */
  startInUpdateMode: () => void;
  install: (job: InstallJob) => Promise<void>;
  /** Tries once more what `done` says is unsent. */
  sendNames: () => Promise<void>;
  /** Opens the saber's card as a drive of this computer, until it is ejected there. Only with our software. */
  openCard: () => Promise<void>;
  /** Puts back what was on the saber before the first time. */
  putBack: () => Promise<void>;
  /** From a click, in `choose` and `power`. */
  choose: () => Promise<void>;
  /** From `eject`: goes on with the card still open on the computer. */
  goOn: () => void;
  /** Stops waiting. Only while nothing is being written. */
  stop: () => void;
}

// ─── Words ───

const BUILD_TROUBLE: Record<BuildTrouble, InstallTrouble> = {
  unreachable: { title: "What we need for building didn't load", text: 'Check your internet connection and try again.' },
  busy: { title: 'Many people are building right now', text: 'Try again in a minute.' },
  'too-slow': { title: 'Building took too long', text: 'Try again. If it keeps happening, take some presets off the list.' },
  'too-big': {
    title: 'This list is too big for your saber',
    text: 'There is not enough room in it for all of these presets. Take some off the list and try again.',
  },
  'not-allowed': {
    title: "Your saber's settings have something we can't build",
    text: 'This can happen with code of your own, or a settings file you pasted.',
  },
  compile: {
    title: "The software couldn't be built",
    text: 'One of the designs has a mistake in it. If you wrote code of your own, look there first. If not, it is our mistake, and we would like to hear about it.',
  },
  'no-memory': {
    title: 'There is not enough memory free',
    text: 'Building takes about 1 GB of memory for a moment. Close other tabs and programs and try again, or use a computer with more memory.',
  },
  broken: { title: 'Something went wrong while building', text: 'Try again. If it keeps happening, restart your browser.' },
};

const NOTHING_CHANGED = 'Nothing on your saber was changed.';

const NAMES_TROUBLE: Record<CardProblem['why'], InstallTrouble> = {
  full: {
    title: "The spoken names don't fit on your saber's card",
    text: 'Take something off the card, or untick “Say the name of each preset” on your list. Its software was not changed.',
  },
  lost: {
    title: 'Your saber stopped answering',
    text: 'We were sending the spoken names to its card. Unplug the cable, turn the saber off and on, plug it in again and try once more. Its software was not changed.',
  },
};

const SILENT =
  "Your saber is plugged in but doesn't answer. Unplug the cable, turn the saber's power off and on, and plug it in again.";

const OTHER_TAB: InstallTrouble = {
  title: 'KyberStation is open in another tab',
  text: 'That tab is putting something on your saber. Go on there, or close it and try again here.',
};

const STAYED_ON: InstallTrouble = {
  title: "Your saber didn't switch to update mode",
  text: `${NOTHING_CHANGED} Unplug the cable, turn the saber's power off and on, plug it in again and try once more. If that doesn't help, the guide “Update mode” shows how to switch it by hand.`,
};

class Trouble extends Error {
  constructor(readonly trouble: InstallTrouble) {
    super(trouble.title);
  }
}

/** Somebody pressed Stop. */
class Stopped extends Error {}

/**
 * Two tabs that talk to one saber get in each other's way: only one of them can
 * have it open. So a tab that puts something on it says so to the others.
 */
const ONE_TAB = 'kyberstation-saber';
const locks = () => (typeof navigator === 'undefined' ? undefined : (navigator.locks as LockManager | undefined));
let thisTabIsBusy = false;
const otherTabIsBusy = async (): Promise<boolean> =>
  !thisTabIsBusy && ((await locks()?.query().catch(() => null))?.held?.some((lock) => lock.name === ONE_TAB) ?? false);
/** Until the promise is over. */
function tellOtherTabs(over: Promise<void>): void {
  thisTabIsBusy = true;
  void Promise.resolve(locks()?.request(ONE_TAB, () => over))
    .catch(() => undefined)
    .finally(() => (thisTabIsBusy = false));
}

const nameOfError = (err: unknown) => (err instanceof DOMException || err instanceof Error ? err.name : '');
/** What the browser says when its window is closed without choosing. */
const choseNothing = (err: unknown) => nameOfError(err) === 'NotFoundError' || nameOfError(err) === 'AbortError';

function whyNotOpen(err: unknown): InstallTrouble {
  if (['SecurityError', 'NetworkError', 'InvalidStateError'].includes(nameOfError(err))) {
    return {
      title: "The computer sees your saber but can't open it",
      text: 'Close other programs and browser tabs that use it. On Windows, it needs a driver once: run proffie-dfu-setup from the Proffieboard setup page, then try again.',
    };
  }
  return { title: "Your saber didn't answer", text: 'Unplug the cable, plug it in again, and try once more.' };
}

// ─── Waiting ───

/** In milliseconds. The tests are less patient. */
export const PATIENCE = {
  lookEvery: 300,
  /** A saber that was chosen before shows up in update mode within about two seconds. */
  updateMode: 4000,
  /** Starting up takes a few seconds, more with a slow card. */
  restart: 15_000,
};

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The saved saber that runs the software built then, if it came from here. */
export const saberWithSoftware = (profiles: readonly SaberProfile[], built: string | null | undefined): SaberProfile | undefined =>
  built ? profiles.find((p) => p.softwareBuilt === built) : undefined;

/** Which saved saber is on the cable. When nobody has said which one is in use, it is this one. */
function whichIsThis(built: string | null): SaberProfile | null {
  const { profiles, getActiveProfile, switchProfile } = useSaberProfileStore.getState();
  const inUse = getActiveProfile();
  const own = saberWithSoftware(profiles, built);
  if (!own) return inUse;
  if (own.id !== inUse?.id && !knownSaber(inUse)) switchProfile(own.id);
  return own;
}

/** The saber in use runs this now, and nothing runs what it had. */
function itRuns(built: string | null, before: string | null | undefined): void {
  const { profiles, getActiveProfile, updateProfile } = useSaberProfileStore.getState();
  const had = saberWithSoftware(profiles, before);
  if (had) updateProfile(had.id, { softwareBuilt: undefined });
  const saber = getActiveProfile();
  if (saber) updateProfile(saber.id, { softwareBuilt: built ?? undefined });
}

/** Keeps what we saw on the card, for when the saber can't say. */
function remember(seen: OnItsCard, saber = useSaberProfileStore.getState().getActiveProfile()): void {
  const { updateProfile } = useSaberProfileStore.getState();
  if (saber) updateProfile(saber.id, { onItsCard: { ...saber.onItsCard, ...seen } });
}

/** One talk at a time: a port can't be opened twice. */
let lastTalk: Promise<unknown> = Promise.resolve();
function talkTo<T>(port: SerialPort, ask: (talk: SaberTalk) => Promise<T>): Promise<T> {
  const answer = lastTalk.then(async () => {
    const talk = await openTalk(port);
    try {
      return await ask(talk);
    } finally {
      await talk.close();
    }
  });
  lastTalk = answer.catch(() => undefined);
  return answer;
}

/** Counts the installs, so one that was stopped can tell. */
let current = 0;
/** What a click chose, for the install that waits for it. */
let chosenDevice: Awaited<ReturnType<typeof chooseDfuDevice>> | null = null;
let chosenPort: SerialPort | null = null;

export const useInstallStore = create<InstallStore>((set, get) => {
  /** True from the first erased page until everything is written and checked. */
  let writing = false;
  let steps: InstallStep[] = [];
  const working = (step: InstallStep, part: number | null = null) => {
    // Two of them only turn out to be needed on the way.
    if (!steps.includes(step)) {
      const at = step === 'backup' ? steps.indexOf('write') : 0;
      steps = [...steps.slice(0, at), step, ...steps.slice(at)];
    }
    set({ state: { at: 'working', steps, step, part }, hint: null });
  };

  /** Looks again and again until something is found, the time is up or somebody stops it. */
  async function until<T>(mine: number, look: () => Promise<T | null>, ms = Infinity): Promise<T | null> {
    const end = Date.now() + ms;
    for (;;) {
      if (mine !== current) throw new Stopped();
      const found = await look();
      if (mine !== current) throw new Stopped();
      if (found !== null || Date.now() >= end) return found;
      await sleep(PATIENCE.lookEvery);
    }
  }

  async function askFacts(port: SerialPort): Promise<SaberFacts | null> {
    const facts = await talkTo(port, askSaber);
    if (!facts) return null;
    const itself = whichIsThis(facts.installed);
    if (facts.sounds) remember({ sounds: facts.sounds, ...(facts.common !== null && { common: facts.common }) }, itself);
    // What it can't say itself, we may have seen before.
    return { ...facts, common: facts.common ?? itself?.onItsCard?.common ?? false };
  }

  /** What is still to go on the card, for another try. */
  let unsent: readonly CardFile[] = [];
  /** @param aloud it just started without them, so it says the name of its preset once they are there. */
  async function sendFiles(files: readonly CardFile[], aloud: boolean): Promise<void> {
    working('names', 0);
    unsent = files;
    try {
      const port = await knownSaberPort();
      if (!port) throw new CardProblem('lost');
      await talkTo(port, async (talk) => {
        await putOnCard(talk, files, (part) => working('names', part));
        if (!aloud) return;
        const preset = (await talk.ask('get_preset')).find((l) => /^\d+$/.test(l));
        if (preset) await talk.ask(`set_preset ${preset}`);
      });
      unsent = [];
    } catch (err) {
      throw err instanceof CardProblem ? err : new CardProblem('lost');
    }
  }

  let building: AbortController | null = null;
  /** The large files can come in while the list is looked over. */
  const getReady = () => {
    const saber = useSaberProfileStore.getState().getActiveProfile();
    void getReadyToBuild(softwareBoard(knownSaber(saber), saber));
  };

  let goOnAnyway = false;
  /**
   * A restart takes the card away from a computer that has it open as a drive,
   * which then complains, and could lose what it was writing. Asked before
   * anything else, so the rest goes by itself.
   */
  async function ejectFirst(mine: number): Promise<void> {
    if (get().saber?.mode !== 'on') return;
    goOnAnyway = false;
    const ask = async <T>(question: (talk: SaberTalk) => Promise<T>) => {
      const port = await knownSaberPort();
      return port && talkTo(port, question).catch(() => null);
    };
    if (!(await ask(askCardInUse))) return;
    if (mine !== current) throw new Stopped();
    set({ state: { at: 'eject' }, hint: null });
    await until(mine, async () => (goOnAnyway || (await ask(askCardInUse)) === false ? true : null));
    // Our own software can take the card back.
    if (goOnAnyway && get().saber?.facts?.cable) await ask((talk) => shareCard(talk, false));
  }

  /** Tells a running saber to switch. Null when it did, but this browser may not see it yet. */
  async function switchOver(mine: number): ReturnType<typeof knownDfuDevice> {
    const port = await knownSaberPort();
    if (!port) return null;
    await lastTalk;
    const left = await restartInUpdateMode(port).catch((err: unknown) => {
      throw new Trouble(whyNotOpen(err));
    });
    const device = left ? await until(mine, knownDfuDevice, PATIENCE.updateMode) : null;
    // Asking for a saber in update mode would show an empty window now.
    if (!device && (await knownSaberPort())) throw new Trouble(STAYED_ON);
    return device;
  }

  async function reachUpdateMode(mine: number): Promise<ConnectedProffieboard> {
    working('update-mode');
    chosenDevice = null;
    let device = (await knownDfuDevice()) ?? (await switchOver(mine));
    while (!device) {
      set({ state: { at: 'choose' }, hint: null });
      const found = await until(mine, async () => chosenDevice ?? (await knownDfuDevice()) ?? ((await knownSaberPort()) && 'on'));
      working('update-mode');
      // Somebody turned it off and on, so it has to switch once more.
      device = found === 'on' ? await switchOver(mine) : found;
    }
    useWebusbStore.getState().setStatus('connecting');
    try {
      const board = await openProffieboardDfu(device);
      useWebusbStore.getState().setDevice(board.device.productName ?? null, board.device.vendorId);
      useWebusbStore.getState().setStatus('connected');
      return board;
    } catch (err) {
      throw new Trouble(whyNotOpen(err));
    }
  }

  /** Does something with a saber in update mode. When it goes wrong before anything was written, the saber starts again. */
  async function inUpdateMode(mine: number, work: (board: ConnectedProffieboard) => Promise<void>): Promise<void> {
    const board = await reachUpdateMode(mine);
    try {
      await work(board);
    } catch (err) {
      if (!writing) await new DfuSeFlasher(board.dfu).leave().catch(() => false);
      throw err;
    } finally {
      await disconnectProffieboardDfu(board);
      // What comes next is said here, not in the status bar.
      useWebusbStore.getState().reset();
    }
  }

  /** Software for another board has the wrong wiring in it, and may not even fit. */
  function checkBoard(board: ConnectedProffieboard, software: Uint8Array): void {
    const wanted = flashBytesOfBoard(software);
    if (wanted === undefined || wanted === board.flashBytes) return;
    const name = (bytes: number) => (bytes <= 256 * 1024 ? 'V2' : 'V3');
    throw new Trouble({
      title: 'This saber has another board than you said',
      text: `It has a Proffieboard ${name(board.flashBytes)}, and this software is for a ${name(wanted)}. ${NOTHING_CHANGED} Choose the right saber above, then try again.`,
    });
  }

  /** Copies what is on the saber, once per saber. */
  async function keepACopy(board: ConnectedProffieboard, wasRunning: boolean): Promise<void> {
    const saber = board.device.serialNumber ?? '';
    if (await loadSaberBackup(saber).catch(() => null)) return;
    working('backup', 0);
    let data: Uint8Array;
    try {
      data = await new DfuSeFlasher(board.dfu).readAll((part) => working('backup', part));
    } catch {
      throw new Trouble({
        title: "We couldn't copy the software that is on your saber",
        text: `So we stopped, because without a copy there is no way back. ${NOTHING_CHANGED} Try once more. If it fails again, the shop may have locked it. Ask them first.`,
      });
    }
    if (inspectFirmwareImage(data).kind !== 'full') {
      // Nothing worth keeping on a saber that didn't start anyway.
      if (!wasRunning) return;
      throw new Trouble({
        title: "The copy of your saber's software doesn't look right",
        text: `So we stopped, because without a good copy there is no way back. ${NOTHING_CHANGED} Try once more.`,
      });
    }
    const day = new Date().toISOString().slice(0, 10);
    saveFile(data, `saber-backup-${day}${saber && `-${saber}`}.bin`);
    await saveSaberBackup(saber, data.slice().buffer).catch(() => undefined);
  }

  /**
   * Whether the saber runs software built at one of these times. Asks until it
   * answers, and says what it runs.
   * @param cable whether that software has our commands
   */
  async function checkIt(mine: number, times: readonly string[], cable: boolean): Promise<string | null> {
    working('check');
    chosenPort = null;
    const answer = async () => {
      const port = chosenPort ?? (await knownSaberPort());
      if (!port) return null;
      return talkTo(port, askVersion).catch(() => null);
    };
    let version = await until(mine, answer, PATIENCE.restart);
    if (!version) {
      set({ state: { at: 'power' }, hint: null });
      version = await until(mine, answer);
    }
    const before = get().saber?.facts ?? { sounds: null, common: false };
    set({ saber: { mode: 'on', facts: { ...before, ...version!, cable } } });
    if (version!.installed && times.length > 0 && !times.includes(version!.installed)) {
      throw new Trouble({
        title: 'Your saber still runs the software it had',
        text: 'The new one was written and checked, but the saber started another. Unplug the cable, turn the saber off and on, and try again.',
      });
    }
    return version!.installed;
  }

  async function run(work: (mine: number) => Promise<InstallState>): Promise<void> {
    const { state } = get();
    if (state.at !== 'idle' && state.at !== 'done' && state.at !== 'trouble') return;
    const mine = ++current;
    let done = () => {};
    try {
      if (await otherTabIsBusy()) throw new Trouble(OTHER_TAB);
      tellOtherTabs(new Promise<void>((resolve) => (done = resolve)));
      set({ state: await work(mine) });
    } catch (err) {
      if (err instanceof Stopped || mine !== current) return;
      const dark = writing;
      const trouble = err instanceof Trouble
        ? err.trouble
        : err instanceof BuildProblem
          ? { ...BUILD_TROUBLE[err.trouble], text: `${BUILD_TROUBLE[err.trouble].text} ${NOTHING_CHANGED}`, lines: err.lines }
          : dark
            ? {
                title: 'The connection was lost while writing',
                text: "Your saber isn't broken, but it stays dark until its software is complete. Check the cable, put the saber in update mode with the two small buttons on its board, and press the button again.",
              }
            : { title: 'Something went wrong', text: `${NOTHING_CHANGED} Unplug the cable, plug it in again, and try once more.` };
      set({ state: { at: 'trouble', trouble, dark }, ...(dark && { saber: { mode: 'update', facts: get().saber?.facts } }) });
    } finally {
      done();
      writing = false;
      useWebusbStore.getState().reset();
    }
  }

  async function write(board: ConnectedProffieboard, software: Uint8Array): Promise<void> {
    working('write', 0);
    writing = true;
    useWebusbStore.getState().setStatus('flashing');
    // The browser asks before the page closes.
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stay);
    try {
      await new DfuSeFlasher(board.dfu).flash({
        firmware: software,
        onProgress: ({ phase, fraction }) => {
          if (phase === 'verifying') useWebusbStore.getState().setStatus('verifying');
          working('write', fraction);
        },
      });
    } finally {
      window.removeEventListener('beforeunload', stay);
    }
    writing = false;
  }

  return {
    state: { at: 'idle' },
    hint: null,
    saber: null,

    async look() {
      if (get().state.at !== 'idle') return;
      // The tab in front asks. One behind it would only be in the way.
      if (document.visibilityState === 'hidden' || (await otherTabIsBusy())) return;
      if (await knownDfuDevice()) {
        set({ saber: { mode: 'update', facts: get().saber?.facts } });
        return;
      }
      const port = await knownSaberPort();
      if (get().state.at !== 'idle') return;
      if (!port) {
        // One in update mode that was never chosen in this browser doesn't show.
        if (get().saber?.mode === 'on') set({ saber: null });
        return;
      }
      // It is on the screen already, so this is only to see whether something changed.
      const quietly = get().saber?.mode === 'on';
      if (!quietly) set({ state: { at: 'connecting' } });
      const facts = await askFacts(port).catch(() => null);
      if (facts && !quietly) getReady();
      const { at } = get().state;
      if (at === (quietly ? 'idle' : 'connecting')) {
        set({ state: { at: 'idle' }, saber: facts && { mode: 'on', facts }, ...(!facts && { hint: SILENT }) });
      }
    },

    async connect() {
      if (get().state.at === 'connecting') return;
      set({ hint: null });
      let port: SerialPort;
      try {
        port = await chooseSaber();
      } catch (err) {
        set({
          hint: choseNothing(err)
            ? "No saber was chosen. Not in the list? Use a cable that carries data, and turn the saber's power on."
            : whyNotOpen(err).text,
        });
        return;
      }
      set({ state: { at: 'connecting' } });
      try {
        const facts = await askFacts(port);
        if (facts) getReady();
        set({
          state: { at: 'idle' },
          saber: facts && { mode: 'on', facts },
          hint: facts ? null : SILENT,
        });
      } catch (err) {
        const { title, text } = whyNotOpen(err);
        set({ state: { at: 'idle' }, saber: null, hint: `${title}. ${text}` });
      }
    },

    startInUpdateMode: () => set({ saber: { mode: 'update' }, hint: null }),

    install: ({ designs, makeFile }) =>
      run(async (mine) => {
        const { saber } = get();
        const { common, sounds, cable = false } = saber?.facts ?? {};
        const { fonts, files, leftOut } = await namesForCard(
          designs.map((d) => {
            const { font } = splitNameFolder(d.fontName);
            const shared = common && !font.split(';').some((f) => f.toLowerCase() === 'common');
            return { name: d.presetName, font: shared ? `${font};common` : font, spokenName: d.spokenName };
          }),
          { foldersOnCard: sounds ?? [] },
        );
        // A folder that isn't on the card makes the saber complain at every
        // preset. Software with our commands can take them before it is replaced.
        const first = files.length > 0 && saber?.mode === 'on' && cable;
        const copied = (await lastSaberBackup().catch(() => null)) !== null;
        steps = [
          'build',
          ...(first ? (['names'] as const) : []),
          'update-mode',
          ...(copied ? [] : (['backup'] as const)),
          'write',
          'check',
          ...(files.length > 0 && !first ? (['names'] as const) : []),
        ];

        working('build');
        await ejectFirst(mine);
        if (mine !== current) throw new Stopped();
        working('build');
        const file = makeFile(designs.map((d, i) => ({ ...d, fontName: fonts[i]! })));
        if (!file) {
          throw new Trouble({ title: "This saber isn't set up yet", text: 'Choose it from the saber list first.' });
        }
        building = new AbortController();
        const built = await buildSoftware(withCable(file), {
          signal: building.signal,
          onPart: (part) => mine === current && (part === null ? working('build') : working('download', part)),
        });
        if (mine !== current) throw new Stopped();
        const image = inspectFirmwareImage(built);
        if (image.kind !== 'full') throw new BuildProblem('broken');

        if (first) {
          await sendFiles(files, false).catch((err: CardProblem) => {
            throw new Trouble(NAMES_TROUBLE[err.why]);
          });
        }
        const times = buildTimes(image.bytes);
        const now = saber?.mode === 'on' ? saber.facts.installed : null;
        const already = now !== null && times.includes(now);
        if (already) {
          itRuns(now, now);
        } else {
          await inUpdateMode(mine, async (board) => {
            checkBoard(board, image.bytes);
            await keepACopy(board, saber?.mode === 'on');
            await write(board, image.bytes);
          });
          itRuns(await checkIt(mine, times, true), now);
        }
        const done = { at: 'done', what: already ? 'already' : 'installed', note: aboutLeftOut(leftOut) ?? undefined } as const;
        if (first || files.length === 0) return done;
        // It has its software already, so this is no reason to call it a failure.
        return sendFiles(files, true).then(
          () => done,
          (err: CardProblem) => ({ ...done, unsent: err.why }),
        );
      }),

    sendNames: () =>
      run(async () => {
        const { state } = get();
        if (state.at !== 'done') return state;
        const { unsent: _, ...done } = state;
        steps = ['names'];
        return sendFiles(unsent, true).then(
          () => done,
          (err: CardProblem) => ({ ...done, unsent: err.why }),
        );
      }),

    openCard: () =>
      run(async (mine) => {
        const port = await knownSaberPort();
        if (!port) throw new Trouble(whyNotOpen(null));
        await talkTo(port, (talk) => shareCard(talk, true)).catch((err: unknown) => {
          throw new Trouble(whyNotOpen(err));
        });
        set({ state: { at: 'card' }, hint: null });
        // Only ever this one question: the saber answers it without touching the card.
        const back = await until(mine, async () => {
          const now = await knownSaberPort();
          return now && (await talkTo(now, cardShared).catch(() => null)) === false ? now : null;
        });
        set({ state: { at: 'connecting' } });
        const facts = await askFacts(back!).catch(() => null);
        set({ saber: facts && { mode: 'on', facts } });
        return { at: 'idle' };
      }),

    putBack: () =>
      run(async (mine) => {
        steps = ['update-mode', 'write', 'check'];
        let times: string[] = [];
        working('update-mode');
        await ejectFirst(mine);
        await inUpdateMode(mine, async (board) => {
          const copy = await loadSaberBackup(board.device.serialNumber ?? '').catch(() => null);
          if (!copy) {
            throw new Trouble({
              title: 'There is no copy of this saber in this browser',
              text: `${NOTHING_CHANGED} The copy was also saved to your downloads. You can put that file back in Advanced, under Put it on my saber, Install your own file.`,
            });
          }
          const image = inspectFirmwareImage(new Uint8Array(copy.data));
          times = buildTimes(image.bytes);
          await write(board, image.bytes);
        });
        // The shop puts the same software on many sabers, so it doesn't say which one this is.
        const before = get().saber?.facts?.installed;
        await checkIt(mine, times, false);
        itRuns(null, before);
        return { at: 'done', what: 'put-back' };
      }),

    async choose() {
      const { at } = get().state;
      try {
        if (at === 'choose') chosenDevice = await chooseDfuDevice();
        else if (at === 'power') chosenPort = await chooseSaber();
      } catch (err) {
        set({
          hint: choseNothing(err)
            ? at === 'choose'
              ? 'Nothing was chosen. If the small window was empty, wait a few seconds and press the button again. If it stays empty, turn your saber off and on: we switch it over once more.'
              : 'Nothing was chosen. If the list was empty, the saber is still off or not plugged in.'
            : whyNotOpen(err).text,
        });
      }
    },

    goOn: () => void (goOnAnyway = true),

    stop() {
      const { state } = get();
      const { at } = state;
      const stillBuilding = at === 'working' && (state.step === 'download' || state.step === 'build');
      if (!stillBuilding && !['choose', 'eject', 'card', 'power', 'done', 'trouble'].includes(at)) return;
      current++;
      building?.abort();
      if (at === 'card') void knownSaberPort().then((port) => port && talkTo(port, (talk) => shareCard(talk, false)));
      // It was restarted for the update, and stays like that until its power goes off.
      set({ state: { at: 'idle' }, hint: null, ...(at === 'choose' && { saber: { mode: 'update', facts: get().saber?.facts } }) });
      if (at !== 'choose') void get().look();
    },
  };
});
