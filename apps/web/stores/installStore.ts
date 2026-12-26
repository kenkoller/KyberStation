// Putting the list on the saber, from the design to a running saber: build the
// software, switch the saber to update mode, copy what is on it, write, and ask
// the saber whether it runs the new software.
//
// It lives in a store, so it goes on when its page is closed, and the page
// shows where it is when it is opened again.

import { create } from 'zustand';
import { activeCard } from '@/lib/activeCard';
import { backupFilesBeforeWrite, listFolderOnCard, verifyFileContents, writeFileToDirectory } from '@/lib/cardDetector';
import { loadNameRecording, loadSaberBackup, saveSaberBackup } from '@/lib/fontDB';
import { BuildProblem, buildSoftware, buildTimes, getReadyToBuild, type BuildTrouble } from '@/lib/install/builder';
import { askCardInUse, askSaber, askVersion, openTalk, type NameToFind, type SaberFacts, type SaberTalk } from '@/lib/install/saberTalk';
import { namesForCard } from '@/lib/namesForCard';
import { knownSaber, softwareBoard, type NamedDesign } from '@/lib/saberPaths';
import { saveFile } from '@/lib/saveFile';
import { listAvailableFonts } from '@/lib/soundFontValidation';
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

/** `download`: what the browser needs to build, the first time. */
export type InstallStep = 'download' | 'build' | 'update-mode' | 'backup' | 'write' | 'check';

export interface InstallTrouble {
  title: string;
  text: string;
  /** What the compiler said, for who wants to know. */
  lines?: readonly string[];
}

export type InstallState =
  | { at: 'idle' }
  | { at: 'connecting' }
  | { at: 'working'; job: 'install' | 'put-back'; step: InstallStep; part: number | null }
  /** Writing the spoken names to the card. */
  | { at: 'names' }
  /** The computer has to let go of the card: the names are on it, or the saber is about to restart. */
  | { at: 'eject'; why: 'names' | 'restart' }
  /** The browser only shows its window for a saber in update mode after a click. */
  | { at: 'choose' }
  /** Written, but the saber didn't come back by itself. */
  | { at: 'power' }
  | { at: 'done'; what: 'installed' | 'already' | 'put-back' }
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
  /** From a click: asks for the card, a drive of this computer now, and puts the spoken names on it. */
  putNames: (designs: readonly NamedDesign[]) => Promise<void>;
  install: (job: InstallJob) => Promise<void>;
  /** Puts back what was on the saber before the first time. */
  putBack: () => Promise<void>;
  /** From a click, in `choose` and `power`. */
  choose: () => Promise<void>;
  /** From `eject`, before a restart: goes on with the card still open on the computer. */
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

class Trouble extends Error {
  constructor(readonly trouble: InstallTrouble) {
    super(trouble.title);
  }
}

/** Somebody pressed Stop. */
class Stopped extends Error {}

const nameOfError = (err: unknown) => (err instanceof DOMException || err instanceof Error ? err.name : '');
/** What the browser says when its window is closed without choosing. */
const choseNothing = (err: unknown) => nameOfError(err) === 'NotFoundError' || nameOfError(err) === 'AbortError';

function whyNotOpen(err: unknown): InstallTrouble {
  if (['SecurityError', 'NetworkError', 'InvalidStateError'].includes(nameOfError(err))) {
    return {
      title: "The computer sees your saber but can't open it",
      text: 'Close other programs and browser tabs that use it. On Windows, the saber needs a driver once: run proffie-dfu-setup, then try again.',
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

/** The recordings of the list, to ask the saber whether they are on its card. */
async function namesOfTheList(): Promise<NameToFind[]> {
  const saber = useSaberProfileStore.getState().getActiveProfile();
  const names: NameToFind[] = [];
  for (const { spokenName } of (saber && activeCard(saber)?.entries) ?? []) {
    const sound = spokenName && (await loadNameRecording(spokenName.recording).catch(() => null));
    if (sound) names.push({ folder: spokenName.folder, bytes: sound.byteLength });
  }
  return names;
}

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
  let job: 'install' | 'put-back' = 'install';
  const working = (step: InstallStep, part: number | null = null) => set({ state: { at: 'working', job, step, part }, hint: null });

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
    const wanted = await namesOfTheList();
    const facts = await talkTo(port, (talk) => askSaber(talk, wanted));
    if (!facts) return null;
    const itself = whichIsThis(facts.installed);
    // What it can't say itself, we may have seen before.
    const known = itself?.onItsCard ?? {};
    if (facts.sounds) {
      remember({
        sounds: facts.sounds,
        ...(facts.common !== null && { common: facts.common }),
        ...(facts.names && { names: wanted.filter((n) => facts.names!.includes(n.folder)) }),
      }, itself);
    }
    return {
      ...facts,
      common: facts.common ?? known.common ?? false,
      names: facts.names ?? wanted.filter((n) => known.names?.some((k) => k.folder === n.folder && k.bytes === n.bytes)).map((n) => n.folder),
    };
  }

  /** Writes the recordings to the card, after a copy of any older ones. */
  async function writeNames(designs: readonly NamedDesign[], card: FileSystemDirectoryHandle): Promise<void> {
    const folders = await listAvailableFonts(card);
    const { files } = await namesForCard(
      designs.map((d) => ({ name: d.presetName, font: splitNameFolder(d.fontName).font, spokenName: d.spokenName })),
      { foldersOnCard: folders, listOnCard: (folder) => listFolderOnCard(card, folder) },
    );
    await backupFilesBeforeWrite(card, files, new Date().toISOString().replace(/[:.]/g, '-'));
    for (const { path, content } of files) {
      const [folder, file] = path.split('/') as [string, string];
      const dir = await card.getDirectoryHandle(folder, { create: true });
      await writeFileToDirectory(dir, file, content as Uint8Array<ArrayBuffer>);
      if (!(await verifyFileContents(dir, file, content))) throw new Error('not written');
    }
    remember({
      common: folders.some((f) => f.toLowerCase() === 'common'),
      names: files.map(({ path, content }) => ({ folder: path.split('/')[0]!, bytes: content.byteLength })),
    });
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
    const inUse = async () => {
      const port = await knownSaberPort();
      return port && talkTo(port, askCardInUse).catch(() => null);
    };
    if (!(await inUse())) return;
    if (mine !== current) throw new Stopped();
    set({ state: { at: 'eject', why: 'restart' }, hint: null });
    await until(mine, async () => (goOnAnyway || (await inUse()) === false ? true : null));
  }

  async function reachUpdateMode(mine: number): Promise<ConnectedProffieboard> {
    working('update-mode');
    chosenDevice = null;
    let device = await knownDfuDevice();
    if (!device) {
      const port = await knownSaberPort();
      if (port) {
        await lastTalk;
        await restartInUpdateMode(port).catch((err: unknown) => {
          throw new Trouble(whyNotOpen(err));
        });
        device = await until(mine, knownDfuDevice, PATIENCE.updateMode);
      }
    }
    if (!device) {
      set({ state: { at: 'choose' }, hint: null });
      device = await until(mine, async () => chosenDevice ?? (await knownDfuDevice()));
      working('update-mode');
    }
    useWebusbStore.getState().setStatus('connecting');
    try {
      const board = await openProffieboardDfu(device!);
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

  /** Whether the saber runs software built at one of these times. Asks until it answers, and says what it runs. */
  async function checkIt(mine: number, times: readonly string[]): Promise<string | null> {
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
    const before = get().saber?.facts ?? { sounds: null, common: false, names: [] };
    set({ saber: { mode: 'on', facts: { ...before, ...version! } } });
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
    try {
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
      if (at === (quietly ? 'idle' : 'connecting')) set({ state: { at: 'idle' }, saber: facts && { mode: 'on', facts } });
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
          hint: facts ? null : "That saber didn't answer. Unplug the cable, plug it in again, and try once more.",
        });
      } catch (err) {
        const { title, text } = whyNotOpen(err);
        set({ state: { at: 'idle' }, saber: null, hint: `${title}. ${text}` });
      }
    },

    startInUpdateMode: () => set({ saber: { mode: 'update' }, hint: null }),

    putNames: (designs) =>
      run(async (mine) => {
        const before = get().state;
        let card: FileSystemDirectoryHandle;
        try {
          card = await (
            window as unknown as { showDirectoryPicker(o: { mode: 'readwrite' }): Promise<FileSystemDirectoryHandle> }
          ).showDirectoryPicker({ mode: 'readwrite' });
        } catch {
          set({ hint: 'No card was chosen.' });
          return before;
        }
        set({ state: { at: 'names' }, hint: null });
        try {
          await writeNames(designs, card);
        } catch {
          throw new Trouble({
            title: "The spoken names couldn't be written to the card",
            text: "Check that the card isn't full and still shows up as a drive on this computer. Then try again.",
          });
        }
        // Restarting the saber while the computer still writes could damage the card.
        set({ state: { at: 'eject', why: 'names' } });
        const facts = await until(mine, async () => {
          const port = await knownSaberPort();
          const now = port && (await askFacts(port).catch(() => null));
          return now?.sounds ? now : null;
        });
        set({ saber: { mode: 'on', facts: facts! } });
        return { at: 'idle' };
      }),

    install: ({ designs, makeFile }) =>
      run(async (mine) => {
        job = 'install';
        const { saber } = get();
        // A folder that isn't on the card would make the saber complain at every preset.
        const { names, common } = saber?.facts ?? {};
        const named = designs.map((d) => {
          const font = splitNameFolder(d.fontName).font;
          const path = [...(d.spokenName && names?.includes(d.spokenName.folder) ? [d.spokenName.folder] : []), font];
          if (common && !font.split(';').some((f) => f.toLowerCase() === 'common')) path.push('common');
          return { ...d, fontName: path.join(';') };
        });

        working('build');
        await ejectFirst(mine);
        if (mine !== current) throw new Stopped();
        working('build');
        const file = makeFile(named);
        if (!file) {
          throw new Trouble({ title: "This saber isn't set up yet", text: 'Choose it from the saber list first.' });
        }
        building = new AbortController();
        const built = await buildSoftware(file, {
          signal: building.signal,
          onPart: (part) => mine === current && (part === null ? working('build') : working('download', part)),
        });
        if (mine !== current) throw new Stopped();
        const image = inspectFirmwareImage(built);
        if (image.kind !== 'full') throw new BuildProblem('broken');
        const times = buildTimes(image.bytes);
        const now = saber?.mode === 'on' ? saber.facts.installed : null;
        if (now && times.includes(now)) {
          itRuns(now, now);
          return { at: 'done', what: 'already' };
        }

        await inUpdateMode(mine, async (board) => {
          checkBoard(board, image.bytes);
          await keepACopy(board, saber?.mode === 'on');
          await write(board, image.bytes);
        });
        itRuns(await checkIt(mine, times), now);
        return { at: 'done', what: 'installed' };
      }),

    putBack: () =>
      run(async (mine) => {
        job = 'put-back';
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
        await checkIt(mine, times);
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
              ? 'Nothing was chosen. If the list was empty, wait a few seconds and press the button again.'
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
      if (!stillBuilding && at !== 'choose' && at !== 'eject' && at !== 'power' && at !== 'done' && at !== 'trouble') return;
      current++;
      building?.abort();
      // It was restarted for the update, and stays like that until its power goes off.
      set({ state: { at: 'idle' }, hint: null, ...(at === 'choose' && { saber: { mode: 'update', facts: get().saber?.facts } }) });
      if (at !== 'choose') void get().look();
    },
  };
});
