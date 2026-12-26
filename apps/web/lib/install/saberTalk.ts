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
   * @param bytes for a command that takes them: a few at a time, whenever it asks for more
   */
  ask(command: string, options?: { waitMs?: number; bytes?: Uint8Array }): Promise<string[]>;
  /** Tells it something and doesn't wait for an answer. */
  tell(command: string): Promise<void>;
  /** Whether it still says hello back. */
  isThere(waitMs: number): Promise<boolean>;
  close(): Promise<void>;
}

/**
 * How long it has to be silent before we hang up, in milliseconds. A saber
 * whose cable was let go in the middle of an answer can wait forever for
 * somebody to take the rest of it, and then nothing on it works until its power
 * goes off (seen on 2026-12-25). The tests are less patient.
 */
export const SILENCE = { answered: 200, unanswered: 1500, atMost: 15_000 };

/** A saber that hangs takes nothing any more, and the browser would wait for it forever. */
export const TAKES = { ms: 5000 };

/** How long an answer may take before the saber gets a nudge, and then twice as long each time. */
export const NUDGE = { ms: 1000 };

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
  let gone = false;
  const listening = (async () => {
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      text += decoder.decode(value, { stream: true });
      lastHeard = Date.now();
      heard();
    }
  })()
    .catch(() => undefined)
    // Unplugged or restarted: nobody has to wait for the rest.
    .finally(() => (gone = true));

  const lines = () => text.split(/\r?\n/);
  /** Waits until it has said something in particular. */
  const hear = (said: () => boolean, waitMs: number) =>
    new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => ((heard = () => {}), resolve(false)), waitMs);
      heard = () => {
        if (!said()) return;
        clearTimeout(timer);
        heard = () => {};
        resolve(true);
      };
      heard();
    });

  /** It took or said nothing for a while, so nothing more is sent. */
  let stuck = false;
  const send = async (bytes: Uint8Array): Promise<void> => {
    if (stuck) return;
    let timer: ReturnType<typeof setTimeout>;
    const tooLong = new Promise<'stuck'>((resolve) => (timer = setTimeout(() => resolve('stuck'), TAKES.ms)));
    const written = writer.write(bytes);
    // It may still fail long after we gave up on it.
    written.catch(() => undefined);
    stuck = (await Promise.race([written, tooLong]).finally(() => clearTimeout(timer))) === 'stuck';
  };
  const sendLine = (line: string) => send(encoder.encode(`${line}\n`));

  let answered = true;
  /**
   * Says something that comes back as it is, and waits for it. Now and then the
   * board keeps the end of an answer to itself until it has more to say (1 in
   * 240 on a real saber on 2026-12-26), so it gets a word to send back.
   */
  const echo = async (line: string, waitMs: number) => {
    await sendLine(line);
    const end = Date.now() + waitMs;
    answered = false;
    for (let pause = NUDGE.ms; !answered && !stuck; pause *= 2) {
      const left = end - Date.now();
      if (left <= 0) break;
      answered = await hear(() => lines().includes(line), Math.min(pause, left));
      if (!answered && left > pause) await sendLine('#still there');
    }
    return answered;
  };

  /** The bytes behind a command, no more at once than the saber can hold. */
  const handOver = async (bytes: Uint8Array, waitMs: number) => {
    /** How many bytes it asked for, every time that it did. */
    const asked = () => lines().slice(0, -1).flatMap((l) => /^kyber_put next (\d+)$/.exec(l)?.[1] ?? []);
    /** It had enough, for better or worse. */
    const ended = () => lines().slice(0, -1).some((l) => /^(kyber_put (?!next)|Whut)/.test(l));
    for (let from = 0, times = 0; from < bytes.length; times++) {
      if (!(await hear(() => asked().length > times || ended(), waitMs)) || ended()) return;
      const many = Number(asked()[times]);
      await send(bytes.subarray(from, from + many));
      if (stuck) return;
      from += many;
    }
    // What marks the end should not come on top of the last ones.
    await hear(ended, NUDGE.ms);
  };

  // Lines can get lost when another program has the port open too (seen on a real
  // saber), and silence would look like an answer. So it says hello until that
  // comes back, and repeats a question that wasn't answered.
  let hellos = 0;
  const hello = (waitMs: number) => echo(`#kyberstation hello ${++hellos}`, waitMs);
  let echoes = false;
  for (let i = 0; i < HELLOS && !echoes && !stuck; i++) echoes = await hello(1000);

  let asked = 0;
  return {
    async ask(command, { waitMs = 3000, bytes } = {}) {
      let end = '';
      for (let tries = echoes ? 2 : 1; tries > 0 && !stuck; tries--) {
        end = `#kyberstation ${++asked}`;
        text = '';
        await sendLine(command);
        if (bytes) await handOver(bytes, waitMs);
        // Software that sends nothing back takes the whole time for every question.
        if (await echo(end, echoes ? waitMs : Math.min(waitMs, 12_000))) break;
        // Slow is fine, but one that doesn't say hello either has hung.
        if (echoes && !(await hello(3000))) stuck = true;
      }
      const all = lines();
      const at = all.indexOf(end);
      return (at < 0 ? all : all.slice(0, at)).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    },
    tell: sendLine,
    isThere: hello,
    async close() {
      const quiet = answered ? SILENCE.answered : SILENCE.unanswered;
      const latest = Date.now() + SILENCE.atMost;
      for (let left = quiet; left > 0 && !gone && Date.now() < latest; left = lastHeard + quiet - Date.now()) {
        await new Promise((done) => setTimeout(done, left));
      }
      writer.releaseLock();
      await reader.cancel().catch(() => undefined);
      await listening;
      reader.releaseLock();
      // With bytes that nobody takes, closing can take forever too.
      await Promise.race([port.close().catch(() => undefined), new Promise((done) => setTimeout(done, TAKES.ms))]);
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
