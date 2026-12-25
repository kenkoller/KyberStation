// Asking a running saber things over USB. The answers are lines of text, and
// other messages can come in between, so every question is followed by a line
// starting with "#": ProffieOS sends those back as they are (common/serial.h),
// which marks the end of the answer.

import type { SerialPort } from '@/lib/webusb';

export interface SaberTalk {
  /** The lines the saber answers with. What it said so far when it takes too long. Only for questions: it may ask twice. */
  ask(command: string, waitMs?: number): Promise<string[]>;
  close(): Promise<void>;
}

/** A saber that is busy starting up needs a few seconds. */
const HELLOS = 3;

export async function openTalk(port: SerialPort): Promise<SaberTalk> {
  await port.open({ baudRate: 115200 });
  const reader = port.readable!.getReader();
  const writer = port.writable!.getWriter();
  let text = '';
  let heard = () => {};
  const listening = (async () => {
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      text += decoder.decode(value, { stream: true });
      heard();
    }
    // Unplugged: whoever is asking gets what there is when the time is up.
  })().catch(() => undefined);

  const lines = () => text.split(/\r?\n/);
  /** Sends something that ends with this line, and waits until the line comes back. */
  const send = async (what: string, end: string, waitMs: number) => {
    text = '';
    const answered = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), waitMs);
      heard = () => {
        if (!lines().includes(end)) return;
        clearTimeout(timer);
        resolve(true);
      };
    });
    await writer.write(new TextEncoder().encode(what));
    const inTime = await answered;
    heard = () => {};
    return inTime;
  };

  // Lines get lost now and then (seen on a real saber while another program had
  // the port open too), and silence would look like an answer. So it says hello
  // until that comes back, and repeats a question that wasn't answered.
  let echoes = false;
  for (let i = 1; i <= HELLOS && !echoes; i++) {
    const hello = `#kyberstation hello ${i}`;
    echoes = await send(`${hello}\n`, hello, 1000);
  }

  let asked = 0;
  return {
    async ask(command, waitMs = 3000) {
      let end = '';
      for (let tries = echoes ? 2 : 1; tries > 0; tries--) {
        end = `#kyberstation ${++asked}`;
        // Software that sends nothing back takes the whole time for every question.
        if (await send(`${command}\n${end}\n`, end, echoes ? waitMs : Math.min(waitMs, 12_000))) break;
      }
      const all = lines();
      const at = all.indexOf(end);
      return (at < 0 ? all : all.slice(0, at)).map((l) => l.trim()).filter(Boolean);
    },
    async close() {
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
  /**
   * The folders with a spoken name that are on its card, out of the ones it was
   * asked about. Null when it can't say: many shops leave `dir` out of their
   * software to save space (DISABLE_DIAGNOSTIC_COMMANDS).
   */
  names: string[] | null;
}

/** A folder with a recording of a preset's name, and how long the file is. */
export interface NameToFind {
  folder: string;
  bytes: number;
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
  for (const question of ['list_current_tracks', 'dir common']) {
    const answer = await talk.ask(question);
    if (answer.some((l) => l.startsWith('SD card is busy'))) return true;
    if (!answer.some((l) => l.startsWith('Whut'))) return false;
  }
  return false;
}

/** What the saber says about itself. Null when it doesn't answer. */
export async function askSaber(talk: SaberTalk, wanted: readonly NameToFind[] = []): Promise<SaberFacts | null> {
  const version = await askVersion(talk);
  if (!version) return null;
  // It opens every folder on the card: 10 seconds for one with 280 of them.
  const folders = await talk.ask('list_fonts', 60_000);
  if (folders.some((l) => /^(SD card is busy|Failed to mount|Whut)/.test(l))) return { ...version, sounds: null, common: null, names: null };
  const found = folders.filter((l) => !NOT_A_FOLDER.test(l));
  // `common` is in this list when it has a hum of its own, but it isn't the sound of a blade.
  const isCommon = (folder: string) => folder.toLowerCase() === 'common';
  const sounds = found.filter((f) => !isCommon(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));
  const listed = found.some(isCommon);
  const common = await talk.ask('dir common');
  if (common.some((l) => l.startsWith('Whut'))) return { ...version, sounds, common: listed || null, names: null };
  const names: string[] = [];
  for (const { folder, bytes } of wanted) {
    // An older recording has another length, and has to be written again.
    if ((await talk.ask(`dir ${folder}`)).some((l) => l.toLowerCase() === `font.wav ${bytes}`)) names.push(folder);
  }
  return { ...version, sounds, common: listed || common.includes('Done listing files.'), names };
}
