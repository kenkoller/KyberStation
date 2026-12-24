// @vitest-environment jsdom
// The Hilt page: picking a hilt, building one from parts, and doing it all without a mouse.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import { HiltPage } from '@/components/editor/hilt/HiltPage';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { allAssemblies, getAssembly, getPartsByType } from '@/lib/hilts';
import { useBladeStore } from '@/stores/bladeStore';
import { useOwnHiltStore } from '@/stores/ownHiltStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const metal = (name: string) => fireEvent.click(within(screen.getByRole('group', { name: 'Metal' })).getByRole('button', { name }));
const parts = () => within(screen.getByRole('list', { name: 'Parts, from the blade down' })).getAllByRole('button', { expanded: undefined })
  .filter((b) => b.hasAttribute('aria-expanded')).map((b) => b.textContent);
const own = () => useOwnHiltStore.getState().hilts;

beforeEach(() => {
  localStorage.clear();
  useOwnHiltStore.setState({ hilts: [], past: {}, future: {} });
  usePreviewSaberStore.getState().change({ hilt: 'graflex-svg' });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const build = () => {
  render(<HiltPage />);
  press('Change this hilt');
};

it('puts a picked hilt on the saber, and leaves the design alone', () => {
  const before = JSON.stringify(useBladeStore.getState().config);
  render(<HiltPage />);
  const windu = screen.getByRole('option', { name: 'Windu' });
  fireEvent.keyDown(windu, { key: 'Enter' });
  expect(usePreviewSaberStore.getState().hilt).toBe('windu');
  expect(windu.getAttribute('aria-selected')).toBe('true');
  expect(JSON.stringify(useBladeStore.getState().config)).toBe(before);
  expect(own()).toEqual([]);
});

it('shows one kind of hilt, or all of them', () => {
  render(<HiltPage />);
  expect(screen.getAllByRole('option')).toHaveLength(allAssemblies().length);
  press('Curved');
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(allAssemblies().filter((a) => a.kind === 'curved').map((a) => a.displayName));
  press('All');
  expect(screen.getAllByRole('option')).toHaveLength(allAssemblies().length);
});

it('lists the parts for one place under headings, and each of them once', () => {
  build();
  press(/^Grip/);
  const lists = screen.getAllByRole('listbox', { name: /^Grip: / });
  expect(lists.length).toBeGreaterThan(3);
  expect(lists.flatMap((l) => within(l).getAllByRole('option').map((o) => o.textContent)).sort()).toEqual(getPartsByType('grip').map((p) => p.displayName).sort());
  fireEvent.click(screen.getByRole('option', { name: 'Stacked leather rings' }));
  expect(own()[0]!.parts[2]).toEqual({ partId: 'stacked-grip' });
});

it('offers the hilt in 3D, and says so when the browser can’t show that', async () => {
  // jsdom has no WebGL.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<HiltPage />);
  const button = screen.getByRole('button', { name: '3D' });
  expect(button.getAttribute('aria-pressed')).toBe('false');
  press('3D');
  expect(button.getAttribute('aria-pressed')).toBe('true');
  expect((await screen.findByText(/can.t show 3D here/, undefined, { timeout: 15000 })).getAttribute('role')).toBe('alert');
  press('3D');
  expect(screen.getByRole('img', { name: 'Graflex hilt' })).toBeTruthy();
}, 20000);

it('works on a copy, so the built-in hilt stays as it is', () => {
  build();
  expect(own()[0]).toMatchObject({ displayName: 'My Graflex', parts: getAssembly('graflex')!.parts });
  expect(usePreviewSaberStore.getState().hilt).toBe(own()[0]!.id);
  metal('Copper');
  expect(own()[0]!.finish).toBe('copper');
  expect(getAssembly('graflex')!.finish).toBe('steel');
});

it('swaps, adds, moves and removes parts, and the focus stays with the part', () => {
  build();
  expect(screen.queryByRole('button', { name: /^Remove: (Blade end|End piece)/ })).toBeNull();
  press('Add a crystal chamber');
  expect(parts()).toEqual(['Blade endFlared, long slots', 'ButtonsClamp with a red button', 'Crystal chamberLong window', 'GripRubber strips', 'End piecePlain cap, belt ring']);
  // One chamber is all a hilt has.
  expect(screen.queryByRole('button', { name: 'Add a crystal chamber' })).toBeNull();
  expect(document.activeElement?.textContent).toBe('Crystal chamberLong window');

  fireEvent.click(screen.getByRole('option', { name: 'Open cage' }));
  press('Closer to the blade: Crystal chamber: Open cage');
  expect(parts()[1]).toBe('Crystal chamberOpen cage');
  // It can't go further up, so the focus is on the row instead of a dead button.
  expect(document.activeElement?.textContent).toBe('Crystal chamberOpen cage');

  press('Remove: Crystal chamber: Open cage');
  expect(document.activeElement?.textContent).toBe('ButtonsClamp with a red button');
  press('Undo');
  expect(parts()[1]).toBe('Crystal chamberOpen cage');
});

it('undoes the hilt with the keyboard, but not while a name is typed', () => {
  const design = vi.fn();
  window.addEventListener('keydown', design);
  build();
  metal('Gold');
  const undo = (el: Element) => fireEvent.keyDown(el, { key: 'z', metaKey: true });
  undo(screen.getByRole('textbox', { name: 'Name of this hilt' }));
  expect(own()[0]!.finish).toBe('gold');
  design.mockClear();
  undo(screen.getByRole('slider', { name: 'Length' }));
  expect(own()[0]!.finish).toBe('steel');
  // The editor's own undo must not run as well.
  expect(design).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole('slider', { name: 'Length' }), { key: 'Z', metaKey: true, shiftKey: true });
  expect(own()[0]!.finish).toBe('gold');
  window.removeEventListener('keydown', design);
});

it('gives one part its own finish, and takes it back for all', () => {
  build();
  press(/^Grip/);
  fireEvent.change(screen.getByRole('combobox', { name: 'Finish' }), { target: { value: 'black' } });
  expect(own()[0]!.parts[2]).toEqual({ partId: 't-tracks-grip', finish: 'black' });
  press('Use this one everywhere');
  expect(own()[0]!.parts).toEqual(getAssembly('graflex')!.parts);
});

it('shows a color only when something on the hilt has it', () => {
  build();
  expect(screen.queryByRole('group', { name: 'Leather and wood color' })).toBeNull();
  press('Add a ring, strap or guard');
  fireEvent.click(screen.getByRole('option', { name: 'Leather strap' }));
  expect(screen.getByRole('group', { name: 'Leather and wood color' })).toBeTruthy();
});

it('says what goes to the saber once there is a crystal, and lights it in the blade’s color', () => {
  useBladeStore.getState().updateConfig({ baseColor: { r: 0, g: 255, b: 0 }, crystal: undefined });
  build();
  expect(screen.queryByText(/Only the light of a crystal chamber/)).toBeNull();
  press('Add a crystal chamber');
  expect(screen.getByText(/Only the light of a crystal chamber/)).toBeTruthy();
  const light = () => screen.getByRole('img', { name: 'My Graflex hilt' }).style.getPropertyValue('--hilt-crystal');
  expect(light()).toBe('rgb(0, 255, 0)');
});

it('asks before it deletes, and then shows the usual hilt', () => {
  build();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  press('Delete');
  expect(own()).toHaveLength(1);
  confirm.mockReturnValue(true);
  press('Delete');
  expect(own()).toEqual([]);
  expect(usePreviewSaberStore.getState().hilt).toBe(USUAL_SABER.hilt);
});

it('offers own hilts on the Hardware page too', () => {
  const id = useOwnHiltStore.getState().add(getAssembly('mpp')!, 'Dad’s old one');
  render(<HardwarePanel />);
  const select = screen.getByLabelText<HTMLSelectElement>('Hilt');
  fireEvent.change(select, { target: { value: id } });
  expect(usePreviewSaberStore.getState().hilt).toBe(id);
  expect(select.selectedOptions[0]!.textContent).toBe('Dad’s old one');
});
