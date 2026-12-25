// ─── Where a spoken name can come from ───
//
// A source hands over a sound in any format the browser reads. Trimming and
// turning it into the file for the card happens afterwards, the same for all
// of them (lib/nameSound.ts). A new source only has to be added to
// NAME_SOURCES: the list for the saber shows a button for each one.

import { MAX_NAME_SECONDS } from './nameSound';

/** One go at getting a sound. */
export interface NameTake {
  /** Null when the person thought better of it. */
  sound: Promise<ArrayBuffer | null>;
  /** Only where something is running that the person ends: a recording. */
  stop?: () => void;
  /** Ends it and throws it away. */
  cancel: () => void;
}

export interface NameSource {
  id: string;
  /** On its button. `again` is for a preset that has a recording already. */
  label: string;
  again: string;
  hint: string;
  available: () => boolean;
  /** The browser may ask for permission first. */
  asks?: boolean;
  /**
   * Called straight from the press on its button, because browsers open a file
   * window or ask for the microphone only then. Fails with an error that
   * `whyNot` can put into words.
   */
  start: (presetName: string) => Promise<NameTake>;
}

/** Leaves room to start late: the quiet part before the name is cut away. */
export const RECORD_AT_MOST_MS = (MAX_NAME_SECONDS + 3) * 1000;

const microphone: NameSource = {
  id: 'microphone',
  label: 'Record',
  again: 'Record again',
  hint: 'Say the name into your microphone. Your browser asks first if it may listen, and the recording stays in this browser',
  asks: true,
  available: () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
  start: async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const release = () => stream.getTracks().forEach((track) => track.stop());
    try {
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      let dropped = false;
      const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };
      const limit = setTimeout(stop, RECORD_AT_MOST_MS);
      const sound = new Promise<ArrayBuffer | null>((done, fail) => {
        const end = () => {
          clearTimeout(limit);
          release();
        };
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onerror = () => {
          end();
          fail(new Error('The recording broke off'));
        };
        recorder.onstop = () => {
          end();
          if (dropped) done(null);
          else new Blob(parts, { type: recorder.mimeType }).arrayBuffer().then(done, fail);
        };
      });
      recorder.start();
      return {
        sound,
        stop,
        cancel: () => {
          dropped = true;
          stop();
        },
      };
    } catch (error) {
      release();
      throw error;
    }
  },
};

const file: NameSource = {
  id: 'file',
  label: 'Choose a file',
  again: 'Choose another file',
  hint: 'Use a sound file from this computer: WAV, MP3 or whatever else your browser can play',
  available: () => true,
  start: async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*,.wav,.mp3,.m4a,.ogg,.flac';
    let cancel = () => {};
    const sound = new Promise<ArrayBuffer | null>((done, fail) => {
      cancel = () => done(null);
      input.addEventListener('cancel', cancel);
      input.addEventListener('change', () => {
        const chosen = input.files?.[0];
        if (chosen) chosen.arrayBuffer().then(done, fail);
        else done(null);
      });
    });
    input.click();
    return { sound, cancel };
  },
};

export const NAME_SOURCES: readonly NameSource[] = [microphone, file];

/** Why a source couldn't start, for the person who pressed its button. */
export function whyNot(error: unknown): string {
  switch ((error as { name?: unknown } | null)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Your browser may not use the microphone. Allow it next to the address of this page, then press Record again. Or choose a file.';
    case 'NotFoundError':
      return 'No microphone found. Connect one, or choose a file.';
    case 'NotReadableError':
      return 'The microphone is busy or not working. Close other programs that use it, or choose a file.';
    default:
      return 'That didn’t work. Try again, or choose a file.';
  }
}
