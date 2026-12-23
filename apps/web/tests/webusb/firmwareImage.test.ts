import { describe, expect, it } from 'vitest';
import {
  BOOT_BLOCK_BYTES,
  firmwareImageProblem,
  inspectFirmwareImage,
} from '@/lib/webusb/firmwareImage';

const RAM_TOP = 0x20028000;

function vectorTable(target: Uint8Array, offset: number, stack: number, reset: number) {
  const view = new DataView(target.buffer, target.byteOffset);
  view.setUint32(offset, stack, true);
  view.setUint32(offset + 4, reset, true);
}

/** What the Proffieboard core writes to ProffieOS.ino.dfu, minus the suffix. */
function fullImage(): Uint8Array {
  const image = new Uint8Array(0x2000).fill(0xaa);
  // Values from a real V3 build: boot block at 0, ProffieOS at 0x400.
  vectorTable(image, 0, 0x2000c000, 0x08000043);
  vectorTable(image, BOOT_BLOCK_BYTES, RAM_TOP, 0x080286a9);
  return image;
}

function withDfuSuffix(image: Uint8Array): Uint8Array {
  const suffix = [
    0xff, 0xff, 0x68, 0x66, 0x09, 0x12, 0x00, 0x01, 0x55, 0x46, 0x44, 0x10, 1, 2, 3, 4,
  ];
  const file = new Uint8Array(image.byteLength + suffix.length);
  file.set(image);
  file.set(suffix, image.byteLength);
  return file;
}

describe('inspectFirmwareImage', () => {
  it('accepts a compiled .dfu and drops its suffix', () => {
    const image = inspectFirmwareImage(withDfuSuffix(fullImage()));
    expect(image.kind).toBe('full');
    expect(image.bytes).toEqual(fullImage());
  });

  it('accepts a full flash backup, which has no suffix', () => {
    const image = inspectFirmwareImage(fullImage());
    expect(image.kind).toBe('full');
    expect(image.bytes.byteLength).toBe(0x2000);
  });

  it('refuses a .iap, with or without its suffix', () => {
    const iap = fullImage().slice(BOOT_BLOCK_BYTES);
    expect(inspectFirmwareImage(iap).kind).toBe('missing-boot-block');
    expect(inspectFirmwareImage(withDfuSuffix(iap)).kind).toBe('missing-boot-block');
  });

  it('refuses files that are not firmware', () => {
    expect(inspectFirmwareImage(new Uint8Array(0)).kind).toBe('unrecognized');
    expect(inspectFirmwareImage(new Uint8Array(4096)).kind).toBe('unrecognized');
    expect(inspectFirmwareImage(new Uint8Array(4096).fill(0xff)).kind).toBe('unrecognized');
  });

  it('reads the right bytes from a view into a larger buffer', () => {
    const padded = new Uint8Array(fullImage().byteLength + 64);
    padded.set(fullImage(), 64);
    expect(inspectFirmwareImage(padded.subarray(64)).kind).toBe('full');
  });
});

describe('firmwareImageProblem', () => {
  it('points a .iap user at the .dfu file', () => {
    const iap = inspectFirmwareImage(fullImage().slice(BOOT_BLOCK_BYTES));
    expect(firmwareImageProblem(iap, 'ProffieOS.ino.iap')).toMatch(/ProffieOS\.ino\.dfu/);
    expect(firmwareImageProblem(inspectFirmwareImage(fullImage()), 'x.dfu')).toBeNull();
  });
});

describe('.iap by name', () => {
  it('is refused even if its contents look complete', () => {
    const image = inspectFirmwareImage(fullImage());
    expect(firmwareImageProblem(image, 'ProffieOS.ino.dfu')).toBeNull();
    expect(firmwareImageProblem(image, 'ProffieOS.ino.IAP')).toMatch(/would not start.*ProffieOS\.ino\.dfu/);
  });
});
