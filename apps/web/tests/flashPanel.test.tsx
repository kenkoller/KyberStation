// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const usb = vi.hoisted(() => ({ connect: vi.fn(), disconnect: vi.fn(async () => true), flash: vi.fn(async () => {}) }));
vi.mock('@/lib/webusb', async (original) => ({
  ...(await original<typeof import('@/lib/webusb')>()),
  connectProffieboardDfu: usb.connect,
  disconnectProffieboardDfu: usb.disconnect,
  DfuSeFlasher: class {
    flash = usb.flash;
  },
}));
vi.mock('@/lib/uiSounds', () => ({ playUISound: vi.fn() }));

import { FlashPanel } from '@/components/editor/FlashPanel';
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
const tickAll = () => screen.getAllByRole('checkbox').forEach((box) => fireEvent.click(box));

beforeEach(() => {
  sessionStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  Object.defineProperty(navigator, 'usb', { value: {}, configurable: true });
  usb.connect.mockResolvedValue({ device: { vendorId: 1, productName: 'Test board' }, dfu: {}, summary: 'Test board' });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (navigator as { usb?: unknown }).usb;
});

describe('FlashPanel', () => {
  it('offers no bundled firmware and says it is unconfirmed', () => {
    const { container } = render(<FlashPanel />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(container.textContent).toMatch(/haven't confirmed it on a real saber/);
  });

  it('needs all three confirmations before it connects', () => {
    render(<FlashPanel />);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    for (const box of boxes) {
      expect(button('Connect Proffieboard').disabled).toBe(true);
      fireEvent.click(box);
    }
    expect(button('Connect Proffieboard').disabled).toBe(false);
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

  it('writes a file the person built, and nothing before one is chosen', async () => {
    render(<FlashPanel />);
    tickAll();
    fireEvent.click(button('Connect Proffieboard'));
    await screen.findByRole('button', { name: 'Write it to the saber' });
    expect(button('Write it to the saber').disabled).toBe(true);

    choose('ProffieOS.ino.dfu', fullImage());
    await waitFor(() => expect(button('Write it to the saber').disabled).toBe(false));
    expect(usb.flash).not.toHaveBeenCalled();
    fireEvent.click(button('Write it to the saber'));
    await screen.findByText(/The file was written and checked/);
    expect(usb.flash).toHaveBeenCalledWith(expect.objectContaining({ firmware: fullImage(), dryRun: false }));
  });

  it('a bad file replaces the earlier choice but keeps the board connected', async () => {
    render(<FlashPanel />);
    tickAll();
    fireEvent.click(button('Connect Proffieboard'));
    choose('ProffieOS.ino.dfu', fullImage());
    await waitFor(() => expect(button('Write it to the saber').disabled).toBe(false));
    choose('huge.bin', new Uint8Array(1024 * 1024 + 1));
    expect((await screen.findByRole('alert')).textContent).toMatch(/too big/);
    expect(button('Write it to the saber').disabled).toBe(true);
    expect(usb.disconnect).not.toHaveBeenCalled();
  });

  it('lets go of the board when the panel closes', async () => {
    const { unmount } = render(<FlashPanel />);
    tickAll();
    fireEvent.click(button('Connect Proffieboard'));
    await screen.findByRole('button', { name: 'Write it to the saber' });
    unmount();
    expect(usb.disconnect).toHaveBeenCalledTimes(1);
  });
});
