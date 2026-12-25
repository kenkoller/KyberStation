import type { SerialPort } from '@/lib/webusb';
import { DFU_REQUEST } from '@/lib/webusb/constants';
import type { USBControlTransferParameters } from '@/lib/webusb/types';
import { MockUsbDevice, type MockUsbDeviceOptions } from '../webusb/mockUsbDevice';

const FLASH = 0x08000000;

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
  /** Which lines get lost after every opening, counted from 1. */
  loses: number[] = [];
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
      case 'list_current_tracks':
        return this.cardInUse ? [busy] : [];
      case 'RebootDFU':
        this.tornOff ||= this.cardInUse;
        this.mode = 'update';
        void this.device.reset();
        return [];
      default:
        return [`Whut? :${command}`];
    }
  }

  private readonly makePort = (): SerialPort => {
    let out: ReadableStreamDefaultController<Uint8Array>;
    let readable: ReadableStream<Uint8Array> | null = null;
    let writable: WritableStream<Uint8Array> | null = null;
    const say = (text: string) => out.enqueue(new TextEncoder().encode(text));
    return {
      getInfo: () => ({ usbVendorId: 0x1209 }),
      get readable() {
        return readable;
      },
      get writable() {
        return writable;
      },
      open: async () => {
        if (this.mode !== 'on') throw new DOMException('Failed to open serial port.', 'NetworkError');
        readable = new ReadableStream({ start: (c) => void (out = c) });
        let rest = '';
        let count = 0;
        writable = new WritableStream({
          write: (chunk) => {
            rest += new TextDecoder().decode(chunk);
            const lines = rest.split(/\r?\n/);
            rest = lines.pop()!;
            // In pieces, with a message of its own in between, as it happens on a real one.
            for (const line of lines.filter(Boolean)) {
              if (this.loses.includes(++count)) continue;
              if (line.startsWith('#')) say(`${line}\r\n`);
              else for (const l of this.answer(line)) say(`${l.slice(0, 3)}`), say(`${l.slice(3)}\r\n`);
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
      requestPort: async () => {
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
