// Asking a running saber things over USB. The answers are lines of text, and
// other messages can come in between, so every question is followed by a line
// starting with "#": ProffieOS sends those back as they are (common/serial.h),
// which marks the end of the answer.

import type { SerialPort } from '@/lib/webusb';
import { cardShared } from './cable';

export interface SaberTalk {
  /**
   * The lines the saber answers with. What it said so far when it takes too
   * long. Only for what may be asked twice.
   * @param bytes what goes right behind the command, for one that takes a file
   */
  ask(command: string, options?: { waitMs?: number; bytes?: Uint8Array }): Promise<string[]>;
  close(): Promise<void>;
}

/**
 * How long it has to be silent before we hang up, in milliseconds. A saber
 * whose cable was let go in the middle of an answer can wait forever for
 * somebody to take the rest of it, and then nothing on it works until its power
 * goes off (seen on 2026-12-25). The tests are less patient.
 */
export const SILENCE = { answered: 200, unanswered: 1500, atMost: 15_000 };

/** A saber that is busy starting up needs a few seconds. */
const HELLOS = 3;

export async function openTalk(port: SerialPort): Promise<SaberTalk> {
  await port.open({ baudRate: 115200 });
  const reader = port.readable!.getReader();
  const writer = port.writable!.getWriter();
  const encoder = new TextEncoder();
  let text = '';
  let heard = () => {};
  let lastHeard = Date.now();
  const listening = (async () => {
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      text += decoder.decode(value, { stream: true });
      lastHeard = Date.now();
      heard();
    }
    // Unplugged: whoever is asking gets what there is when the time is up.
  })().catch(() => undefined);

  const lines = () => text.split(/\r?\n/);
  let answered = true;
  /** Sends something and then this line, and waits until the line comes back. */
  const send = async (command: string, bytes: Uint8Array | undefined, end: string, waitMs: number) => {
    text = '';
    const back = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), waitMs);
      heard = () => {
        if (!lines().includes(end)) return;
        clearTimeout(timer);
        resolve(true);
      };
    });
    if (command) await writer.write(encoder.encode(`${command}\n`));
    if (bytes) await writer.write(bytes);
    await writer.write(encoder.encode(`${end}\n`));
    answered = await back;
    heard = () => {};
    return answered;
  };

  // Lines get lost now and then (seen on a real saber while another program had
  // the port open too), and silence would look like an answer. So it says hello
  // until that comes back, and repeats a question that wasn't answered.
  let echoes = false;
  for (let i = 1; i <= HELLOS && !echoes; i++) {
    const hello = `#kyberstation hello ${i}`;
    echoes = await send('', undefined, hello, 1000);
  }

  let asked = 0;
  return {
    async ask(command, { waitMs = 3000, bytes } = {}) {
      let end = '';
      for (let tries = echoes ? 2 : 1; tries > 0; tries--) {
        end = `#kyberstation ${++asked}`;
        // Software that sends nothing back takes the whole time for every question.
        if (await send(command, bytes, end, echoes ? waitMs : Math.min(waitMs, 12_000))) break;
      }
      const all = lines();
      const at = all.indexOf(end);
      return (at < 0 ? all : all.slice(0, at)).map((l) => l.trim()).filter(Boolean);
    },
    async close() {
      const quiet = answered ? SILENCE.answered : SILENCE.unanswered;
      const latest = Date.now() + SILENCE.atMost;
      for (let left = quiet; left > 0 && Date.now() < latest; left = lastHeard + quiet - Date.now()) {
        await new Promise((done) => setTimeout(done, left));
      }
      writer.releaseLock();
      await reader.cancel().catch(() => undefined);
      await listening;
      reader.releaseLock();
      await port.close().catch(() => undefined);
    },
  };
}

export interface SaberFacts {
  /** Its version of ProffieOS, e.g. "v7.12". */
  software: string;
  /** When the software on it was built, e.g. "Dec 25 2026 14:14:21". Every build has its own. */
  installed: string | null;
  /** The sound folders on its card. Null when it can't look, because the computer is using the card. */
  sounds: string[] | null;
  /** The card has a folder `common`, for sounds every preset shares. Null when it can't say. */
  common: boolean | null;
  /** Its software has our own commands, so files can go to its card over the cable. */
  cable: boolean;
}

/** Messages the saber may send at any time, and its way of saying it doesn't know a command. */
const NOT_A_FOLDER = /^(Welcome to|For available|https?:|SD card|Unmounting|Failed|Whut|Battery|Ack)|[\\/:*?"<>|]/;

/** When its software was built. Null when it doesn't answer. */
export async function askVersion(talk: SaberTalk): Promise<Pick<SaberFacts, 'software' | 'installed'> | null> {
  const lines = await talk.ask('version');
  const installed = lines.map((l) => /^installed: (.+)$/.exec(l)?.[1]).find(Boolean);
  const software = lines.find((l) => /^v?\d+\.\w/.test(l));
  return installed || software ? { software: software ?? 'ProffieOS', installed: installed ?? null } : null;
}

/**
 * Whether the computer has its card open as a drive. Asked with something short
 * that needs the card; a saber that knows neither question counts as free.
 */
export async function askCardInUse(talk: SaberTalk): Promise<boolean> {
  const shared = await cardShared(talk);
  if (shared !== null) return shared;
  for (const question of ['list_current_tracks', 'dir common']) {
    const answer = await talk.ask(question);
    if (answer.some((l) => l.startsWith('SD card is busy'))) return true;
    if (!answer.some((l) => l.startsWith('Whut'))) return false;
  }
  return false;
}

/** What the saber says about itself. Null when it doesn't answer. */
export async function askSaber(talk: SaberTalk): Promise<SaberFacts | null> {
  const version = await askVersion(talk);
  if (!version) return null;
  const shared = await cardShared(talk);
  const cable = shared !== null;
  const unknown = { ...version, sounds: null, common: null, cable };
  // Reading the card while the computer opens it could make the saber hang.
  if (shared) return unknown;
  // It opens every folder on the card: 10 seconds for one with 280 of them.
  const folders = await talk.ask('list_fonts', { waitMs: 60_000 });
  if (folders.some((l) => /^(SD card is busy|Failed to mount|Whut)/.test(l))) return unknown;
  const found = folders.filter((l) => !NOT_A_FOLDER.test(l));
  // `common` is in this list when it has a hum of its own, but it isn't the sound of a blade.
  const isCommon = (folder: string) => folder.toLowerCase() === 'common';
  const sounds = found.filter((f) => !isCommon(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));
  if (found.some(isCommon)) return { ...unknown, sounds, common: true };
  // Many shops leave `dir` out of their software to save space (DISABLE_DIAGNOSTIC_COMMANDS).
  const common = await talk.ask('dir common');
  return { ...unknown, sounds, common: common.some((l) => l.startsWith('Whut')) ? null : common.includes('Done listing files.') };
}
