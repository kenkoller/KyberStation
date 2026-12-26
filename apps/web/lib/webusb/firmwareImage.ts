import { STM32L4_FLASH_BASE } from './constants';

/**
 * Checks that a firmware file is laid out to boot when written to the start
 * of flash (0x08000000), which is where the flash panel writes it.
 *
 * The Proffieboard Arduino core emits two files per build:
 *
 *   ProffieOS.ino.dfu  the full image: a 1 KiB boot block at 0x08000000,
 *                      then ProffieOS, whose vector table is at 0x08000400
 *   ProffieOS.ino.iap  the same image with the boot block removed
 *                      (`objcopy -R .boot`), so its first byte belongs at
 *                      0x08000400
 *
 * Writing the .iap to 0x08000000 erases the boot block and shifts ProffieOS
 * 1 KiB below the address it was linked for. The write verifies cleanly and
 * the board then never starts. Both files end in a 16-byte DFU suffix that
 * must not be written to flash.
 */

/** Size of the boot block, i.e. the offset of the ProffieOS vector table. */
export const BOOT_BLOCK_BYTES = 0x400;

const DFU_SUFFIX_BYTES = 16;
const FLASH_LIMIT = STM32L4_FLASH_BASE + 0x100000;
const SRAM_START = 0x20000000;
const SRAM_LIMIT = 0x20050000;

export type FirmwareImageKind =
  /** Boot block + application. Safe to write at 0x08000000. */
  | 'full'
  /** Application without its boot block (a `.iap`). Will not boot. */
  | 'missing-boot-block'
  /** Doesn't start with a Cortex-M vector table for this chip. */
  | 'unrecognized';

export interface FirmwareImage {
  kind: FirmwareImageKind;
  /** The image with any DFU suffix removed: the bytes to write. */
  bytes: Uint8Array;
}

function hasDfuSuffix(file: Uint8Array): boolean {
  if (file.byteLength < DFU_SUFFIX_BYTES) return false;
  const end = file.byteLength;
  // Suffix tail: 'U' 'F' 'D', bLength (16), dwCRC (4 bytes).
  return (
    file[end - 8] === 0x55 &&
    file[end - 7] === 0x46 &&
    file[end - 6] === 0x44 &&
    file[end - 5] === DFU_SUFFIX_BYTES
  );
}

/** Reset handler address if a plausible vector table sits at `offset`. */
function resetHandlerAt(bytes: Uint8Array, offset: number): number | undefined {
  if (bytes.byteLength < offset + 8) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const stackPointer = view.getUint32(offset, true);
  const reset = view.getUint32(offset + 4, true);
  const stackOk =
    stackPointer > SRAM_START && stackPointer <= SRAM_LIMIT && stackPointer % 4 === 0;
  // Bit 0 marks Thumb code and is always set in a Cortex-M vector.
  const resetOk = reset % 2 === 1 && reset > STM32L4_FLASH_BASE && reset < FLASH_LIMIT;
  return stackOk && resetOk ? reset : undefined;
}

export function inspectFirmwareImage(file: Uint8Array): FirmwareImage {
  const bytes = hasDfuSuffix(file)
    ? file.subarray(0, file.byteLength - DFU_SUFFIX_BYTES)
    : file;

  const firstReset = resetHandlerAt(bytes, 0);
  if (firstReset === undefined) return { kind: 'unrecognized', bytes };

  const startsInBootBlock = firstReset < STM32L4_FLASH_BASE + BOOT_BLOCK_BYTES;
  if (startsInBootBlock && resetHandlerAt(bytes, BOOT_BLOCK_BYTES) !== undefined) {
    return { kind: 'full', bytes };
  }
  return { kind: 'missing-boot-block', bytes };
}

/**
 * How much flash the board has that this software was built for. ProffieOS
 * starts its stack at the end of the chip's memory, which gives the chip away.
 * Undefined for software we don't know.
 */
export function flashBytesOfBoard(bytes: Uint8Array): number | undefined {
  if (bytes.byteLength < BOOT_BLOCK_BYTES + 4) return undefined;
  const stack = new DataView(bytes.buffer, bytes.byteOffset).getUint32(BOOT_BLOCK_BYTES, true);
  // From the linker scripts of the Proffieboard core 4.6: V2 has 64 KB of memory, V3 has 160 KB.
  if (stack === 0x20010000) return 256 * 1024;
  if (stack === 0x20028000) return 512 * 1024;
  return undefined;
}

/** Why an image was refused, in words for the flash panel; null if it's fine. */
export function firmwareImageProblem(image: FirmwareImage, fileName: string): string | null {
  // The core never puts a boot block in a .iap, so refuse it by name as well.
  const kind = /\.iap$/i.test(fileName) ? 'missing-boot-block' : image.kind;
  switch (kind) {
    case 'full':
      return null;
    case 'missing-boot-block':
      return `${fileName} is missing its first part, the boot block, so the saber would not start. That is what a .iap file is. Choose the ProffieOS.ino.dfu file from the same build folder instead.`;
    case 'unrecognized':
      return `${fileName} doesn't look like Proffieboard firmware. Choose the ProffieOS.ino.dfu file from your build folder, or a full backup of your saber.`;
  }
}
