import { sumOf } from '@/lib/install/cable';
import type { SerialPort } from '@/lib/webusb';
import { DFU_REQUEST } from '@/lib/webusb/constants';
import type { USBControlTransferParameters } from '@/lib/webusb/types';
import { MockUsbDevice, type MockUsbDeviceOptions } from '../webusb/mockUsbDevice';

const FLASH = 0x08000000;

/** What it hears when the page tells the board itself to switch to update mode. */
export const SIGNAL = '(signal)';

/** Software for a saber: a boot block, ProffieOS's start, and when it was built. */
export function software(built: string, kilobytes = 8): Uint8Array {
  const image = new Uint8Array(kilobytes * 1024).fill(0xaa);
  const view = new DataView(image.buffer);
  // Values from a real V3 build.
  view.setUint32(0, 0x2000c000, true);
  view.setUint32(4, 0x08000043, true);
  view.setUint32(0x400, 0x20028000, true);
  view.setUint32(0x404, 0x080286a9, true);
  image.set(new TextEncoder().encode(`\0${built}\0`), 0x800);
  return image;
}

/**
 * A saber on a cable: it answers over USB while it runs, turns into another USB
 * device in update mode, and runs whatever was written when it comes back.
 */
export class PretendSaber {
  mode: 'on' | 'update' | 'off' = 'on';
  sounds = ['Vader_KP_R1', 'Ahsoka_KP', 'Rey'];
  /** Other folders on its card, with the files in them and how long they are. */
  folders: Record<string, Record<string, number>> = {};
  /** Many shops leave `dir` out of their software. */
  canDir = true;
  /** The computer has the card open as a drive. */
  cardInUse = false;
  /** It runs software of ours, with commands for its card. So does whatever is written later. */
  cable = false;
  /** What came over the cable, by path. */
  files = new Map<string, Uint8Array>();
  /** It is busy: its next answers start this many milliseconds after the question. */
  stutters: number[] = [];
  /** Somebody hung up while it was still going to say something. */
  cutOff = false;
  /** What it says to the next pieces of a file instead of taking them, e.g. "again". */
  refuses: string[] = [];
  /** Which lines get lost after every opening, counted from 1. */
  loses: number[] = [];
  /** How often it misses that it should switch to update mode. */
  deaf = 0;
  /** It hangs after this many bytes of a file, and takes nothing more until its power goes off. */
  hangsAfter = Infinity;
  /** How often it keeps the end of an answer to itself until it has more to say. */
  keepsBack = 0;
  /** The most bytes of a file that were on their way to it at once. */
  most = 0;
  /** It restarted while the computer had the card open. */
  tornOff = false;
  /** The browser's windows were answered before. */
  allowed = { serial: false, usb: false };
  /** Whether it starts by itself after the write, as opposed to needing a hand. */
  comesBack = true;
  /** What it was told, without the lines that mark the end of an answer. */
  heard: string[] = [];
  readonly device: MockUsbDevice;

  constructor(readonly built: string, options: MockUsbDeviceOptions = {}) {
    const leave = () => {
      this.mode = this.comesBack ? 'on' : 'off';
      this.cable = this.installed() !== this.built;
    };
    this.device = new (class extends MockUsbDevice {
      async controlTransferOut(setup: USBControlTransferParameters, data?: BufferSource) {
        const result = await super.controlTransferOut(setup, data);
        if (setup.request === DFU_REQUEST.DNLOAD && !data?.byteLength) leave();
        return result;
      }
    })({ strictState: true, ...options });
    software(built).forEach((byte, i) => this.device.writtenBytes.set(FLASH + i, byte));
  }

  /** The time inside what is written on its chip. */
  private installed(): string {
    const at = (i: number) => this.device.writtenBytes.get(FLASH + 0x801 + i) ?? 0;
    return String.fromCharCode(...Array.from({ length: this.built.length }, (_, i) => at(i)));
  }

  private answer(command: string): string[] {
    this.heard.push(command);
    const busy = 'SD card is busy, flags=  scsi medium';
    const folder = /^dir (.+)$/.exec(command)?.[1];
    if (this.cable && command.startsWith('kyber_drive')) {
      if (command !== 'kyber_drive') this.cardInUse = command === 'kyber_drive on';
      return [`kyber_drive ${this.cardInUse ? 'on' : 'off'}`];
    }
    const file = /^kyber_sum (.+)$/.exec(command)?.[1];
    if (file && this.cable) {
      const bytes = this.files.get(file);
      return [`kyber_sum ${bytes ? `${bytes.length} ${sumOf(bytes)}` : 'none'}`];
    }
    if (folder && this.canDir) {
      if (this.cardInUse) return [busy, 'No such directory.'];
      const files = this.folders[folder];
      return files ? [...Object.entries(files).map(([name, size]) => `${name} ${size}`), 'Done listing files.'] : ['No such directory.'];
    }
    switch (command) {
      case 'version':
        return ['v7.12', 'config/kyberstation.h', 'prop: SaberFett263Buttons', 'buttons: 2', `installed: ${this.installed()}`];
      case 'list_fonts':
        // Every folder with a hum, `common` too when it has one, and a message once it is done.
        return this.cardInUse
          ? [busy]
          : [...Object.keys(this.folders).filter((f) => 'hum.wav' in this.folders[f]!), ...this.sounds, 'Unmounting SD Card.'];
      case 'get_preset':
        return ['0'];
      case 'set_preset 0':
        return [];
      case 'list_current_tracks':
        return this.cardInUse ? [busy] : [];
      case 'RebootDFU':
        this.switchOver();
        return [];
      default:
        return [`Whut? :${command}`];
    }
  }

  private switchOver(): void {
    if (this.deaf-- > 0) return;
    this.tornOff ||= this.cardInUse;
    this.mode = 'update';
    void this.device.reset();
  }

  /** Takes the bytes behind a `kyber_put`. */
  private take(command: string, bytes: Uint8Array): string[] {
    const [, offset, , sum, path] = /^kyber_put (\d+) (\d+) (\w+) (.+)$/.exec(command)!;
    const refusal = this.refuses.shift();
    if (refusal) return [`kyber_put ${refusal}`];
    if (sumOf(bytes) !== sum) return ['kyber_put again'];
    const before = Number(offset) ? this.files.get(path!)!.subarray(0, Number(offset)) : [];
    this.files.set(path!, new Uint8Array([...before, ...bytes]));
    return ['kyber_put ok'];
  }

  private readonly makePort = (): SerialPort => {
    let out: ReadableStreamDefaultController<Uint8Array>;
    let readable: ReadableStream<Uint8Array> | null = null;
    let writable: WritableStream<Uint8Array> | null = null;
    let baud = 0;
    let kept = '';
    const say = (text: string) => {
      out.enqueue(new TextEncoder().encode(kept + text));
      kept = '';
    };
    return {
      getInfo: () => ({ usbVendorId: 0x1209 }),
      get readable() {
        return readable;
      },
      get writable() {
        return writable;
      },
      setSignals: async ({ dataTerminalReady }) => {
        if (baud !== 1200 || dataTerminalReady) return;
        this.heard.push(SIGNAL);
        this.switchOver();
      },
      open: async ({ baudRate }) => {
        if (this.mode !== 'on') throw new DOMException('Failed to open serial port.', 'NetworkError');
        baud = baudRate;
        readable = new ReadableStream({ start: (c) => void (out = c) });
        let rest = new Uint8Array();
        let count = 0;
        /** A piece of a file it is taking in. */
        let piece: { line: string; bytes: Uint8Array; length: number; asked: number } | null = null;
        const next = () => {
          const many = Math.min(piece!.length - piece!.asked, 1024);
          piece!.asked += many;
          say(`kyber_put next ${many}\r\n`);
        };
        writable = new WritableStream({
          write: (chunk) => {
            rest = new Uint8Array([...rest, ...chunk]);
            for (;;) {
              if (piece) {
                this.most = Math.max(this.most, rest.length);
                if ((this.hangsAfter -= rest.length) < 0) return new Promise<void>(() => {});
                piece.bytes = new Uint8Array([...piece.bytes, ...rest]);
                rest = new Uint8Array();
                if (piece.bytes.length > piece.asked) throw new Error('more than it asked for');
                if (piece.bytes.length < piece.asked) return;
                if (piece.asked < piece.length) return next();
                for (const l of this.take(piece.line, piece.bytes)) say(`${l}\r\n`);
                piece = null;
                return;
              }
              const end = rest.indexOf(10);
              if (end < 0) return;
              const line = new TextDecoder().decode(rest.subarray(0, end)).trim();
              rest = rest.slice(end + 1);
              if (!line || this.loses.includes(++count)) continue;
              const bytes = this.cable ? Number(/^kyber_put \d+ (\d+)/.exec(line)?.[1] ?? 0) : 0;
              if (bytes) {
                piece = { line, bytes: new Uint8Array(), length: bytes, asked: 0 };
                next();
                continue;
              }
              const answer = line.startsWith('#') ? [] : this.answer(line);
              // It is gone before it could say anything.
              if (this.mode !== 'on') return void out.close();
              const wait = this.stutters.shift();
              if (wait) {
                setTimeout(() => {
                  if (readable) for (const l of [line, ...answer]) say(`${l}\r\n`);
                  else this.cutOff = true;
                }, wait);
                continue;
              }
              if (line.startsWith('#')) {
                if (/^#kyberstation \d/.test(line) && this.keepsBack-- > 0) kept = `${line}\r\n`;
                else say(`${line}\r\n`);
              }
              // In pieces, as it happens on a real one.
              for (const l of answer) say(l.slice(0, 3)), say(`${l.slice(3)}\r\n`);
            }
          },
        });
        say('Welcome to ProffieOS v7.12\r\nBattery voltage: 3.90\r\n');
      },
      close: async () => {
        readable = writable = null;
      },
    };
  };

  private readonly port = this.makePort();

  /** What the page gets from the browser. */
  readonly navigator = {
    serial: {
      getPorts: async () => (this.allowed.serial && this.mode === 'on' ? [this.port] : []),
      requestPort: async (_options?: { filters: { usbVendorId: number }[] }) => {
        if (this.mode !== 'on') throw new DOMException('No port selected by the user.', 'NotFoundError');
        this.allowed.serial = true;
        return this.port;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    usb: {
      getDevices: async () => (this.allowed.usb && this.mode === 'update' ? [this.device] : []),
      requestDevice: async () => {
        if (this.mode !== 'update') throw new DOMException('No device selected.', 'NotFoundError');
        this.allowed.usb = true;
        return this.device;
      },
    },
  };
}
