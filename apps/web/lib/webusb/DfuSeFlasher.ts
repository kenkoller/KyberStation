import type { DfuDevice } from './DfuDevice';
import { DfuError } from './DfuDevice';
import { DfuState } from './types';
import type { FlashOptions, FlashProgress, DfuMemoryRegion } from './types';
import {
  DFUSE_COMMAND,
  STM32L4_FLASH_BASE,
  DFU_DEFAULT_TRANSFER_SIZE,
  FIRMWARE_MAX_BYTES,
} from './constants';
import { findInternalFlash, pagesToErase } from './memoryLayout';

/**
 * Writes a whole firmware image over DfuSe: ERASE the pages, SET_ADDRESS,
 * DNLOAD the blocks, read them back and compare, then leave update mode.
 */
export class DfuSeFlasher {
  constructor(
    private readonly dfu: DfuDevice,
    private readonly sleep: (ms: number) => Promise<void> = defaultSleep,
  ) {}

  async flash(options: FlashOptions): Promise<FlashResult> {
    const {
      firmware,
      startAddress = STM32L4_FLASH_BASE,
      onProgress,
      signal,
      verifyAfterWrite = true,
      dryRun = false,
    } = options;

    if (firmware.byteLength === 0) {
      throw new DfuError('The firmware file is empty. Nothing was written.');
    }
    if (firmware.byteLength > FIRMWARE_MAX_BYTES) {
      throw new DfuError(
        `Firmware is ${firmware.byteLength} bytes, more than the ${FIRMWARE_MAX_BYTES} that fit.`,
      );
    }

    const layout = this.getActiveLayout();
    if (!layout) {
      throw new DfuError('Active alternate has no parsed memory layout');
    }

    const flashRegion = findInternalFlash(layout);
    if (!flashRegion) {
      throw new DfuError('No writable internal-flash region found');
    }

    this.assertFitsInFlash(firmware.byteLength, startAddress, flashRegion);
    this.checkAbort(signal);

    // 1) Make sure the device is in dfuIDLE before we begin — in case a
    //    previous flash attempt left it in dfuERROR.
    await this.ensureIdle();
    this.checkAbort(signal);

    // 2) Erase every page that will be written.
    const pages = pagesToErase(layout, startAddress, firmware.byteLength);
    const progress: FlashProgressState = {
      onProgress,
      bytesTotal: firmware.byteLength,
      bytesWritten: 0,
      eraseTotal: pages.length,
      eraseDone: 0,
    };

    emit(progress, {
      phase: 'erasing',
      fraction: 0,
      message: dryRun
        ? `Practice run: would erase ${pages.length} page${pages.length === 1 ? '' : 's'}`
        : `Erasing ${pages.length} page${pages.length === 1 ? '' : 's'}`,
    });

    for (const pageAddress of pages) {
      this.checkAbort(signal);
      if (!dryRun) await this.eraseePage(pageAddress);
      progress.eraseDone++;
      // Erase phase is short; weight it as the first 10% of total progress.
      emit(progress, {
        phase: 'erasing',
        fraction: 0.1 * (progress.eraseDone / Math.max(1, progress.eraseTotal)),
      });
    }

    // 3) Write firmware as a sequence of DNLOAD blocks. DfuSe treats each
    //    block number ≥2 as an offset from the pointer set by SET_ADDRESS.
    //    So we set the pointer to `startAddress`, then download blocks
    //    starting at block 2.
    if (!dryRun) await this.setAddressPointer(startAddress);
    this.checkAbort(signal);

    // Prefer the bootloader's advertised wTransferSize when we've read the
    // functional descriptor. Fall back to the spec-typical 2048 otherwise.
    const transferSize = this.dfu.getTransferSize(DFU_DEFAULT_TRANSFER_SIZE);
    const totalBlocks = Math.ceil(firmware.byteLength / transferSize);

    emit(progress, {
      phase: 'writing',
      fraction: 0.1,
      message: dryRun
        ? `Practice run: would write ${firmware.byteLength} bytes (${totalBlocks} blocks of up to ${transferSize} bytes each)`
        : `Writing ${firmware.byteLength} bytes (${totalBlocks} blocks)`,
      bytesWritten: 0,
      bytesTotal: firmware.byteLength,
    });

    for (let i = 0; i < totalBlocks; i++) {
      this.checkAbort(signal);
      const blockStart = i * transferSize;
      const blockEnd = Math.min(blockStart + transferSize, firmware.byteLength);
      const chunk = firmware.subarray(blockStart, blockEnd);

      if (!dryRun) {
        // DfuSe block numbering: block 0 = command, block 1 reserved,
        // data starts at block 2 (see AN3156 §4.2). Copy the subarray into
        // a fresh ArrayBuffer so TypeScript doesn't widen the buffer type
        // to ArrayBufferLike (which isn't assignable to BufferSource in
        // some lib.dom.d.ts revisions).
        const blockCopy = new Uint8Array(chunk.length);
        blockCopy.set(chunk);
        await this.dfu.download(i + 2, blockCopy);
        await this.dfu.pollUntilIdle([DfuState.dfuDNLOAD_IDLE], this.sleep);
      }

      progress.bytesWritten = blockEnd;
      emit(progress, {
        phase: 'writing',
        fraction: 0.1 + 0.7 * (progress.bytesWritten / Math.max(1, progress.bytesTotal)),
        bytesWritten: progress.bytesWritten,
        bytesTotal: progress.bytesTotal,
      });
    }

    // 4) Optional verification — UPLOAD every block back from the device
    //    and compare against the source firmware. Catches bit-flips /
    //    incomplete writes that would otherwise leave the user trusting
    //    a corrupt image.
    if (verifyAfterWrite && !dryRun) {
      await this.verifyFlash({
        firmware,
        startAddress,
        transferSize,
        totalBlocks,
        onProgress,
        signal,
      });
    }

    // 5) Leave update mode, so the saber starts what was just written.
    this.checkAbort(signal);

    if (dryRun) {
      emit(progress, {
        phase: 'done',
        fraction: 1,
        message:
          'Practice run finished. Nothing was written.',
        bytesWritten: progress.bytesTotal,
        bytesTotal: progress.bytesTotal,
      });
      return { restarted: false };
    }

    emit(progress, {
      phase: 'manifesting',
      fraction: 0.95,
      message: 'Finishing. Keep the cable in.',
    });

    const restarted = await this.leaveUpdateMode(startAddress);

    emit(progress, {
      phase: 'done',
      fraction: 1,
      message: 'Written and checked.',
      bytesWritten: progress.bytesTotal,
      bytesTotal: progress.bytesTotal,
    });
    return { restarted };
  }

  /**
   * Read the whole flash, for a backup. Changes nothing on the board. Uses the
   * same requests as the check after a write.
   */
  async readAll(onProgress?: (fraction: number) => void): Promise<Uint8Array> {
    const region = findInternalFlash(this.getActiveLayout() ?? []);
    if (!region) throw new DfuError('No internal-flash region found');
    const length = region.sectorCount * region.sectorSize;
    const transferSize = this.dfu.getTransferSize(DFU_DEFAULT_TRANSFER_SIZE);
    const out = new Uint8Array(length);

    await this.ensureIdle();
    await this.setAddressPointer(region.startAddress);
    await this.dfu.abort();
    for (let offset = 0, block = 2; offset < length; offset += transferSize, block++) {
      const want = Math.min(transferSize, length - offset);
      const chunk = await this.dfu.upload(block, want);
      if (chunk.byteLength !== want) {
        throw new DfuError(`UPLOAD block ${block} returned ${chunk.byteLength} of ${want} bytes`);
      }
      out.set(chunk, offset);
      onProgress?.((offset + want) / length);
    }
    await this.dfu.abort();
    return out;
  }

  /** Starts the software that is on the chip, when nothing was written. Returns whether the chip left update mode. */
  async leave(): Promise<boolean> {
    const region = findInternalFlash(this.getActiveLayout() ?? []);
    if (!region) return false;
    await this.ensureIdle();
    return this.leaveUpdateMode(region.startAddress);
  }

  /**
   * Read every block we just wrote and compare to the source firmware.
   * DfuSe reuses the block-number scheme from DNLOAD: block N ≥ 2 reads
   * from `address_pointer + (N - 2) * transferSize`.
   */
  private async verifyFlash(args: {
    firmware: Uint8Array;
    startAddress: number;
    transferSize: number;
    totalBlocks: number;
    onProgress?: (progress: FlashProgress) => void;
    signal?: AbortSignal;
  }): Promise<void> {
    const { firmware, startAddress, transferSize, totalBlocks, onProgress, signal } = args;

    // Re-set the address pointer so UPLOAD starts at the same base address.
    await this.setAddressPointer(startAddress);
    this.checkAbort(signal);

    // setAddressPointer leaves the device in dfuDNLOAD_IDLE (it's a DNLOAD
    // block 0 command under the hood). UPLOAD is only valid from dfuIDLE,
    // so abort back to dfuIDLE before reading. The STM32 bootloader
    // preserves the address pointer through ABORT — same pattern dfu-util
    // uses for dfuse_upload_bin.
    await this.dfu.abort();
    this.checkAbort(signal);

    onProgress?.({
      phase: 'verifying',
      fraction: 0.8,
      message: `Verifying ${firmware.byteLength} bytes`,
      bytesWritten: 0,
      bytesTotal: firmware.byteLength,
    });

    let bytesVerified = 0;
    for (let i = 0; i < totalBlocks; i++) {
      this.checkAbort(signal);
      const blockStart = i * transferSize;
      const blockEnd = Math.min(blockStart + transferSize, firmware.byteLength);
      const expected = firmware.subarray(blockStart, blockEnd);

      const readBack = await this.dfu.upload(i + 2, expected.length);

      for (let j = 0; j < expected.length; j++) {
        if (readBack[j] !== expected[j]) {
          throw new DfuError(
            `Verification failed at block ${i + 2}, byte offset ${blockStart + j}: expected 0x${expected[j].toString(16).padStart(2, '0')}, got 0x${readBack[j].toString(16).padStart(2, '0')}`,
          );
        }
      }

      bytesVerified = blockEnd;
      onProgress?.({
        phase: 'verifying',
        fraction: 0.8 + 0.15 * (bytesVerified / Math.max(1, firmware.byteLength)),
        bytesWritten: bytesVerified,
        bytesTotal: firmware.byteLength,
      });
    }
  }

  // ─── Internals ─────────────────────────────────────────────────────────────

  private getActiveLayout(): DfuMemoryRegion[] | undefined {
    const active = this.dfu.alternates.find(
      (alt) => alt.alternateSetting === this.dfu.activeAlternate,
    );
    return active?.memoryLayout;
  }

  private assertFitsInFlash(
    firmwareBytes: number,
    startAddress: number,
    region: DfuMemoryRegion,
  ): void {
    if (startAddress < region.startAddress) {
      throw new DfuError(
        `Start address 0x${startAddress.toString(16)} is below flash base 0x${region.startAddress.toString(16)}`,
      );
    }
    const regionEnd = region.startAddress + region.sectorCount * region.sectorSize;
    if (startAddress + firmwareBytes > regionEnd) {
      throw new DfuError(
        `Firmware (${firmwareBytes} bytes) does not fit in writable flash region (${regionEnd - startAddress} bytes available from 0x${startAddress.toString(16)})`,
      );
    }
  }

  private async ensureIdle(): Promise<void> {
    const state = await this.dfu.getState();
    if (state === DfuState.dfuERROR) {
      await this.dfu.clearStatus();
    }
    // Some devices come up in dfuDNLOAD_IDLE — abort to return to dfuIDLE.
    if (
      state === DfuState.dfuDNLOAD_IDLE ||
      state === DfuState.dfuUPLOAD_IDLE ||
      state === DfuState.dfuDNLOAD_SYNC
    ) {
      await this.dfu.abort();
    }
  }

  /** Send DfuSe SET_ADDRESS command (0x21 + 4-byte LE address) at block 0. */
  private async setAddressPointer(address: number): Promise<void> {
    const payload = new Uint8Array(5);
    payload[0] = DFUSE_COMMAND.SET_ADDRESS;
    payload[1] = address & 0xff;
    payload[2] = (address >> 8) & 0xff;
    payload[3] = (address >> 16) & 0xff;
    payload[4] = (address >> 24) & 0xff;
    await this.dfu.download(0, payload);
    await this.dfu.pollUntilIdle([DfuState.dfuDNLOAD_IDLE], this.sleep);
  }

  /** Send DfuSe ERASE command (0x41 + 4-byte LE address) at block 0. */
  private async eraseePage(address: number): Promise<void> {
    const payload = new Uint8Array(5);
    payload[0] = DFUSE_COMMAND.ERASE_PAGE;
    payload[1] = address & 0xff;
    payload[2] = (address >> 8) & 0xff;
    payload[3] = (address >> 16) & 0xff;
    payload[4] = (address >> 24) & 0xff;
    await this.dfu.download(0, payload);
    await this.dfu.pollUntilIdle([DfuState.dfuDNLOAD_IDLE], this.sleep);
  }

  /**
   * Ask the bootloader to start the new software, with the same requests in
   * the same order as dfu-util's `:leave`, which restarted both of our boards:
   * SET_ADDRESS to the start of the image, an empty DNLOAD at block 2, then one
   * GET_STATUS, which is what makes the chip go.
   *
   * The image is already written and checked by now, so nothing here is a
   * failed install. Returns whether the chip left; if not, the person has to
   * turn it off and on.
   */
  private async leaveUpdateMode(startAddress: number): Promise<boolean> {
    try {
      // After reading back, the chip is in dfuUPLOAD_IDLE and refuses writes.
      await this.dfu.abort();
      await this.setAddressPointer(startAddress);
    } catch {
      return false;
    }
    try {
      await this.dfu.download(2, undefined);
      const { state } = await this.dfu.getStatus();
      return LEAVING_STATES.includes(state);
    } catch (err) {
      // The chip restarts without waiting to answer, so a lost connection is
      // the normal end. A refused request (stall) is not.
      return !(err instanceof DfuError);
    }
  }

  private checkAbort(signal?: AbortSignal): void {
    if (signal?.aborted) {
      throw new DfuError('Flash operation aborted by user');
    }
  }
}

const LEAVING_STATES: readonly DfuState[] = [
  DfuState.dfuMANIFEST_SYNC,
  DfuState.dfuMANIFEST,
  DfuState.dfuMANIFEST_WAIT_RESET,
];

export interface FlashResult {
  /** The chip left update mode by itself. If not, turning it off and on starts the new software. */
  restarted: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface FlashProgressState {
  onProgress?: (progress: FlashProgress) => void;
  bytesTotal: number;
  bytesWritten: number;
  eraseTotal: number;
  eraseDone: number;
}

function emit(state: FlashProgressState, progress: FlashProgress): void {
  state.onProgress?.(progress);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
