import { describe, expect, it } from 'vitest';
import { parseFileList } from '../src/FontParser';
import { FontPlayer } from '../src/FontPlayer';
import { placeSound, soundsFor, splitFonts, type SoundPart } from '../src/soundNames';

const file = (path: string) => {
  const made = new File([], path.split('/').pop()!);
  if (path.includes('/')) Object.defineProperty(made, 'webkitRelativePath', { value: path, configurable: true });
  return made;
};
const font = (...paths: string[]) => parseFileList(paths.map(file)).files.map((f) => ({ file: f }));
const playing = (paths: string[], part: SoundPart) => soundsFor(font(...paths), part)?.sounds.map((s) => s.file.name);

describe('the name ProffieOS reads a file under', () => {
  it.each([
    ['clsh.wav', 'clsh'],
    ['Vader/clsh03.wav', 'clsh'],
    ['Vader/clsh/clsh03.wav', 'clsh'],
    ['Vader/clsh/003.wav', 'clsh'],
    ['Vader/clsh/000/012.wav', 'clsh'],
    ['Vader/alt001/hum/hum01.wav', 'hum'],
    ['Vader/IN01.WAV', 'in'],
    ['Vader/swingl4.wav', 'swingl'],
  ])('%s', (path, name) => {
    expect(placeSound(path).name).toBe(name);
  });

  it.each(['Vader/inert.wav', 'Vader/clash_loud.wav', 'Vader/tracks/march.wav', 'Vader/001.wav'])('%s: none', (path) => {
    expect(placeSound(path).name).toBeNull();
  });
});

describe('what plays, as in hybrid_font.h', () => {
  it('takes the first name the font has', () => {
    expect(playing(['out1.wav', 'poweron1.wav'], 'out')).toEqual(['out1.wav']);
    expect(playing(['poweron1.wav'], 'out')).toEqual(['poweron1.wav']);
    expect(playing(['hum.wav', 'humm.wav'], 'hum')).toEqual(['humm.wav']);
    expect(playing(['clash1.wav', 'clsh1.wav'], 'clash')).toEqual(['clsh1.wav']);
    expect(playing(['blaster1.wav'], 'blast')).toEqual(['blaster1.wav']);
  });

  it('turns off with one of poweroff and pwroff when there is no in, and never with pstoff', () => {
    expect(playing(['poweroff.wav', 'pwroff1.wav', 'pstoff.wav'], 'in')).toEqual(['poweroff.wav', 'pwroff1.wav']);
    expect(playing(['pstoff.wav'], 'in')).toBeUndefined();
  });

  it('plays a clash for a missing stab, and nothing for a missing force', () => {
    expect(playing(['clsh1.wav'], 'stab')).toEqual(['clsh1.wav']);
    expect(playing(['clsh1.wav', 'swng1.wav'], 'force')).toBeUndefined();
  });

  it('falls back from melt to drag to lockup', () => {
    expect(playing(['drag.wav', 'lockup.wav'], 'melt')).toEqual(['drag.wav']);
    expect(playing(['lockup.wav', 'bgnlock.wav'], 'melt')).toEqual(['lockup.wav']);
    expect(playing(['lockup.wav', 'bgnlock.wav'], 'bgnmelt')).toEqual(['bgnlock.wav']);
    expect(playing(['bgndrag.wav', 'lockup.wav'], 'bgnlb')).toBeUndefined();
    expect(playing(['clash1.wav', 'clsh1.wav'], 'endmelt')).toEqual(['clash1.wav']);
  });

  it('does not play the sound of a blaster for a blocked shot', () => {
    expect(playing(['blast1.wav'], 'blast')).toBeUndefined();
  });
});

describe('splitFonts', () => {
  const paths = (files: File[]) => files.map((f) => f.webkitRelativePath);

  it('finds one font, also in a folder further in', () => {
    expect(splitFonts([file('Vader/hum.wav'), file('Vader/clsh/clsh1.wav'), file('Vader/config.ini')])).toMatchObject([
      { name: 'Vader' },
    ]);
    const [found] = splitFonts([file('Download/Vader/Proffie/hum.wav'), file('Download/Vader/Proffie/smoothsw.ini')]);
    expect(found.name).toBe('Proffie');
    expect(paths(found.files)).toEqual(['Proffie/hum.wav', 'Proffie/smoothsw.ini']);
  });

  it('finds every font of a collection, and leaves out what the Mac adds', () => {
    const fonts = splitFonts(
      ['All/Vader/hum.wav', 'All/Force/hum.wav', 'All/Force/tracks/march.wav', 'All/Vader/._hum.wav', 'All/readme.txt'].map(file),
    );
    expect(fonts.map((f) => f.name)).toEqual(['Force', 'Vader']);
    expect(paths(fonts[0].files)).toEqual(['Force/hum.wav', 'Force/tracks/march.wav']);
    expect(fonts[1].files).toHaveLength(1);
  });

  it('keeps sounds in a folder of extras with their font', () => {
    const fonts = splitFonts(['Vader/hum.wav', 'Vader/extras/hum2.wav'].map(file));
    expect(fonts).toHaveLength(1);
    expect(fonts[0].files).toHaveLength(2);
  });

  it('takes loose files as one font, and finds nothing in a folder without sounds', () => {
    expect(splitFonts([file('hum.wav'), file('clsh1.wav')])).toMatchObject([{ name: 'My sounds' }]);
    expect(splitFonts([file('Photos/beach.jpg'), file('Photos/song.wav')])).toEqual([]);
  });
});

describe('FontPlayer', () => {
  const started: Array<{ buffer: unknown; at: number; loop: boolean; stop: number | null }> = [];
  const node = () => ({
    connect: () => {},
    disconnect: () => {},
    gain: { value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} },
  });
  const context = {
    currentTime: 10,
    createGain: node,
    createBufferSource: () => {
      const source = {
        ...node(),
        buffer: null as unknown,
        loop: false,
        addEventListener() {},
        start: (at: number) => started.push({ buffer: source.buffer, at, loop: source.loop, stop: null }),
        stop: (at: number) => {
          const mine = started.find((s) => s.buffer === source.buffer && s.stop === null);
          if (mine) mine.stop = at;
        },
      };
      return source;
    },
  } as unknown as AudioContext;
  const sound = (duration: number) => ({ duration }) as AudioBuffer;

  it('plays the begin sound, then loops until it is let go, and ends with the end sound', () => {
    started.length = 0;
    const player = new FontPlayer(context);
    const [begin, loop, end] = [sound(0.5), sound(2), sound(1)];
    player.hold(begin, loop);
    player.hold(begin, loop);
    expect(started).toMatchObject([
      { buffer: begin, at: 10, loop: false },
      { buffer: loop, at: 10.5, loop: true },
    ]);
    player.release(end);
    expect(started.map((s) => s.stop)).toEqual([10.003, 10.003, null]);
    expect(started[2].buffer).toBe(end);
  });

  it('plays sounds in turn, and fades the hum', () => {
    started.length = 0;
    const player = new FontPlayer(context);
    const hum = sound(3);
    player.playHum(hum);
    player.stopHum();
    player.play(sound(1.5), sound(1));
    expect(started[0].stop).toBe(10.2);
    expect(started.slice(1).map((s) => s.at)).toEqual([10, 11.5]);
  });
});
