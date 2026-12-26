// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState, type ComponentType } from 'react';
import { lazyPart, useOpened } from '@/components/shared/lazyPart';

const Part = ({ text }: { text: string }) => <p>{text}</p>;

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('lazyPart', () => {
  it('downloads once, and shows a part that is already there without a loading state', async () => {
    const load = vi.fn(async () => Part);
    const Lazy = lazyPart(load, { name: 'the part' });
    const first = render(<Lazy text="one" />);
    expect(screen.getByRole('status').textContent).toContain('Loading the part');
    await screen.findByText('one');
    first.unmount();

    render(<Lazy text="two" />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('two')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('preloading means no loading state later', async () => {
    const Lazy = lazyPart(async () => Part, { name: 'the part' });
    Lazy.preload();
    await act(async () => {});
    render(<Lazy text="ready" />);
    expect(screen.getByText('ready')).toBeTruthy();
  });

  it('a failed download says so, and can be tried again', async () => {
    const load = vi.fn(async (): Promise<ComponentType<{ text: string }>> => Part);
    load.mockRejectedValueOnce(new Error('ChunkLoadError'));
    const Lazy = lazyPart(load, { name: 'the part' });
    render(<Lazy text="here" />);
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't load the part");
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await screen.findByText('here')).toBeTruthy();
  });

  it('a failed preload is silent and is tried again when the part is shown', async () => {
    const load = vi.fn(async (): Promise<ComponentType<{ text: string }>> => Part);
    load.mockRejectedValueOnce(new Error('offline'));
    const Lazy = lazyPart(load, { name: 'the part' });
    Lazy.preload();
    await act(async () => {});
    render(<Lazy text="here" />);
    expect(await screen.findByText('here')).toBeTruthy();
  });

  it('a dialog that did not load can be closed', async () => {
    const close = vi.fn();
    const Lazy = lazyPart<{ onClose: () => void }>(() => Promise.reject(new Error('offline')), {
      name: 'the dialog',
      as: 'dialog',
      onClose: (p) => p.onClose(),
    });
    render(<Lazy onClose={close} />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledOnce();
  });
});

describe('the advanced editor', () => {
  it('offers Simple when it cannot be downloaded, so nobody is stuck', async () => {
    vi.doMock('@/components/layout/WorkbenchLayout', () => {
      throw new Error('ChunkLoadError');
    });
    const { WorkbenchLayout } = await import('@/components/layout/lazyShells');
    const { useEditorLevelStore } = await import('@/stores/editorLevelStore');
    useEditorLevelStore.setState({ level: 'advanced' });
    render(<WorkbenchLayout />);
    fireEvent.click(await screen.findByRole('button', { name: 'Use Simple' }));
    expect(useEditorLevelStore.getState().level).toBe('simple');
    vi.doUnmock('@/components/layout/WorkbenchLayout');
  });
});

describe('useOpened', () => {
  it('mounts on first open and keeps what was typed after closing', () => {
    const Draft = ({ open }: { open: boolean }) => {
      const [text, setText] = useState('');
      return open ? <input aria-label="draft" value={text} onChange={(e) => setText(e.target.value)} /> : null;
    };
    const Host = () => {
      const [open, setOpen] = useState(false);
      const opened = useOpened(open);
      return (
        <>
          <button onClick={() => setOpen(!open)}>{opened ? 'mounted' : 'not mounted'}</button>
          {opened && <Draft open={open} />}
        </>
      );
    };
    render(<Host />);
    const button = screen.getByRole('button', { name: 'not mounted' });
    fireEvent.click(button);
    fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'half done' } });
    fireEvent.click(button);
    expect(screen.queryByLabelText('draft')).toBeNull();
    fireEvent.click(button);
    expect(screen.getByLabelText<HTMLInputElement>('draft').value).toBe('half done');
  });
});

describe('dialogs opened by a button', () => {
  it('take the focus and close on Escape, though they mount already open', async () => {
    vi.doMock('@/components/editor/CardWriter', () => ({ CardWriter: () => <button>Write</button> }));
    const { CardWriterModal } = await import('@/components/shared/lazyParts');
    const close = vi.fn();
    const onClose = () => close();
    render(<CardWriterModal isOpen onClose={onClose} board="xenopixel" />);
    const dialog = await screen.findByRole('dialog', {}, { timeout: 20_000 });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
  }, 30_000);
});
