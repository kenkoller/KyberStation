// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const usb = vi.hoisted(() => ({
  connect: vi.fn(),
  disconnect: vi.fn(async () => true),
  flash: vi.fn(async (_options: { firmware: Uint8Array; dryRun: boolean }) => ({ restarted: true })),
  readAll: vi.fn(async (_onProgress?: (fraction: number) => void): Promise<Uint8Array> => new Uint8Array()),
  canSwitch: vi.fn(() => true),
  switchMode: vi.fn(async () => true),
}));
vi.mock('@/lib/webusb', async (original) => ({
  ...(await original<typeof import('@/lib/webusb')>()),
  connectProffieboardDfu: usb.connect,
  disconnectProffieboardDfu: usb.disconnect,
  DfuSeFlasher: class {
    flash = usb.flash;
    readAll = usb.readAll;
  },
  canSwitchToUpdateMode: usb.canSwitch,
  switchToUpdateMode: usb.switchMode,
}));

import { FlashPanel } from '@/components/editor/FlashPanel';
import { byId } from '@kyberstation/hardware-profiles';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

/** Boot block at 0 and ProffieOS at 0x400, as in a real .dfu. */
function fullImage(): Uint8Array {
  const image = new Uint8Array(0x2000).fill(0xaa);
  const view = new DataView(image.buffer);
  view.setUint32(0, 0x2000c000, true);
  view.setUint32(4, 0x08000043, true);
  view.setUint32(0x400, 0x20028000, true);
  view.setUint32(0x404, 0x080286a9, true);
  return image;
}

function choose(name: string, bytes: Uint8Array) {
  const file = new File([bytes as BlobPart], name);
  file.arrayBuffer = async () => bytes.slice().buffer as ArrayBuffer;
  fireEvent.change(screen.getByLabelText('Software file'), { target: { files: [file] } });
}

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const HAVE_BACKUP = /I already have a full backup/;
const OWN_RISK = /at my own risk/;
const write = () => button('Write it to the saber');
const connect = async (serialNumber = 'A1') => {
  usb.connect.mockResolvedValueOnce({ device: { vendorId: 1, productName: 'Test board', serialNumber }, dfu: {}, summary: 'Test board' });
  fireEvent.click(button('Connect'));
  await screen.findByText(/Connected: Test board/);
};

beforeEach(() => {
  sessionStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  Object.defineProperty(navigator, 'usb', { value: {}, configurable: true });
  URL.createObjectURL = vi.fn(() => 'blob:backup');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  delete (navigator as { usb?: unknown }).usb;
});

describe('FlashPanel', () => {
  it('offers no bundled firmware and says what has and has not been tried', () => {
    const { container } = render(<FlashPanel />);
    expect(screen.queryByText(/variant/i)).toBeNull();
    // docs/HARDWARE_VALIDATION_TODO.md, Phase C: two writes on 2026-04-20.
    expect(container.textContent).toMatch(/In April 2026 it worked on one of our sabers/);
    expect(container.textContent).toMatch(/worked on our 89sabers V3\.9-BT in December 2026/);
  });

  it('writes only with a file, a backup and a yes', async () => {
    render(<FlashPanel />);
    await connect();
    expect(write().disabled).toBe(true);
    choose('ProffieOS.ino.dfu', fullImage());
    await screen.findByText(/^Before you can start: save a backup in step 3, tick the box above\.$/);
    fireEvent.click(screen.getByLabelText(HAVE_BACKUP));
    expect(write().disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(OWN_RISK));
    expect(write().disabled).toBe(false);
    fireEvent.click(screen.getByLabelText(HAVE_BACKUP));
    expect(write().disabled).toBe(true);
  });

  it('saves a backup that it can put back, for this saber only', async () => {
    usb.readAll.mockResolvedValueOnce(fullImage());
    render(<FlashPanel />);
    await connect('A1');
    fireEvent.click(button('Save a backup'));
    await screen.findByText(/^saber-backup-\d{4}-\d\d-\d\d-A1\.bin$/);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
    fireEvent.click(button('Disconnect'));
    await waitFor(() => button('Connect'));
    await connect('B2');
    expect(screen.queryByText(/^saber-backup/)).toBeNull();
    expect(button('Save a backup').disabled).toBe(false);
  });

  it('does not count a copy that would not start, or one it could not read', async () => {
    usb.readAll.mockResolvedValueOnce(new Uint8Array(0x2000).fill(0xff));
    render(<FlashPanel />);
    await connect();
    fireEvent.click(button('Save a backup'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/doesn't look like working saber software/);
    expect((screen.getByLabelText(HAVE_BACKUP) as HTMLInputElement).checked).toBe(false);

    usb.readAll.mockRejectedValueOnce(new Error('stall'));
    fireEvent.click(button('Save a backup'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/there is no backup/);
    expect(usb.disconnect).toHaveBeenCalledTimes(1);
  });

  it('switches the saber over, and shows the two buttons for one that does not answer', async () => {
    render(<FlashPanel />);
    expect(screen.getByRole('img', { name: /BOOT is the right one, RESET the left one/ })).toBeTruthy();
    usb.switchMode.mockResolvedValueOnce(true);
    fireEvent.click(button('Switch the saber to update mode'));
    await screen.findByText(/^It has switched\./);
    usb.switchMode.mockResolvedValueOnce(false);
    fireEvent.click(button('Switch the saber to update mode'));
    await screen.findByText(/didn't switch\./);
    usb.switchMode.mockRejectedValueOnce(new Error('port is open'));
    fireEvent.click(button('Switch the saber to update mode'));
    await screen.findByText(/didn't answer.*two buttons/);
  });

  it('says why the list can be empty', async () => {
    render(<FlashPanel />);
    usb.connect.mockRejectedValueOnce(new DOMException('No device selected.', 'NotFoundError'));
    fireEvent.click(button('Connect'));
    await screen.findByText(/isn't in update mode yet/);
  });

  it("only takes .dfu and .bin files, and refuses a .iap by name or by contents", async () => {
    render(<FlashPanel />);
    expect(screen.getByLabelText('Software file').getAttribute('accept')).toBe('.dfu,.bin');
    choose('ProffieOS.ino.iap', fullImage());
    expect((await screen.findByRole('alert')).textContent).toMatch(/would not start/);
    choose('renamed.dfu', fullImage().slice(0x400));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/^⚠ renamed\.dfu.*would not start/));
    expect(screen.queryByText(/^Chosen:/)).toBeNull();
  });

  const readyToWrite = async () => {
    render(<FlashPanel />);
    await connect();
    choose('ProffieOS.ino.dfu', fullImage());
    fireEvent.click(screen.getByLabelText(HAVE_BACKUP));
    fireEvent.click(screen.getByLabelText(OWN_RISK));
    await waitFor(() => expect(write().disabled).toBe(false));
  };

  it('writes the file the person built, and says whether the saber restarted', async () => {
    await readyToWrite();
    expect(usb.flash).not.toHaveBeenCalled();
    usb.flash.mockResolvedValueOnce({ restarted: false });
    fireEvent.click(write());
    expect((await screen.findByText(/The file was written and checked/)).textContent).toMatch(/hasn't restarted by itself.*turn off all power/);
    expect(usb.flash).toHaveBeenCalledWith(expect.objectContaining({ firmware: fullImage(), dryRun: false }));
  });

  it('writes to a kind of saber that never started with own software only after an extra yes', async () => {
    const chassis = byId('89sabers-v3.9-bt')!;
    const before = chassis.customFirmware;
    chassis.customFirmware = 'fails';
    try {
      const profile = useSaberProfileStore.getState().createProfile('Test');
      useSaberProfileStore.getState().updateProfile(profile.id, { hardwareProfileId: chassis.id });
      useSaberProfileStore.getState().switchProfile(profile.id);
      render(<FlashPanel />);
      await connect();
      choose('ProffieOS.ino.dfu', fullImage());
      fireEvent.click(screen.getByLabelText(HAVE_BACKUP));
      fireEvent.click(screen.getByLabelText(OWN_RISK));
      await screen.findByText('Before you can start: read the warning at the top.');
      expect(write().disabled).toBe(true);
      fireEvent.click(screen.getByLabelText(/^Flash anyway/));
      expect(write().disabled).toBe(false);
    } finally {
      chassis.customFirmware = before;
    }
  });

  it("can't be stopped halfway through a write, and the page asks before it closes", async () => {
    await readyToWrite();
    let finish = (_: { restarted: boolean }) => {};
    usb.flash.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    fireEvent.click(write());
    await screen.findByText(/Keep the cable in/);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    const leaving = () => {
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(leaving()).toBe(true);
    finish({ restarted: true });
    await screen.findByText(/is restarting with it now/);
    expect(leaving()).toBe(false);
  });

  it('a practice run needs only a file, and can be stopped', async () => {
    render(<FlashPanel />);
    await connect();
    choose('ProffieOS.ino.dfu', fullImage());
    fireEvent.click(screen.getByLabelText(/Practice run/));
    await waitFor(() => expect(button('Start the practice run').disabled).toBe(false));
    usb.flash.mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.click(button('Start the practice run'));
    await screen.findByRole('button', { name: 'Cancel' });
    expect(usb.flash).toHaveBeenCalledWith(expect.objectContaining({ dryRun: true }));
  });

  it('a bad file replaces the earlier choice but keeps the board connected', async () => {
    await readyToWrite();
    choose('huge.bin', new Uint8Array(1024 * 1024 + 1));
    expect((await screen.findByRole('alert')).textContent).toMatch(/too big/);
    expect(write().disabled).toBe(true);
    expect(usb.disconnect).not.toHaveBeenCalled();
  });

  it('lets go of the board when the panel closes', async () => {
    const { unmount } = render(<FlashPanel />);
    await connect();
    unmount();
    expect(usb.disconnect).toHaveBeenCalledTimes(1);
  });
});
