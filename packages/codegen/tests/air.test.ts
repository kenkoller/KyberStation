// Words and pictures in the air: the dots, the code and the way back.
import { describe, expect, it } from 'vitest';
import {
  AIR_STYLE, airBytes, bentPicture, buildConfigFile, buildPresetsArray, checkCode, CODE_SNIPPETS, designComment, flashCostOfStyles, formatCode,
  generateStyleCode, packPicture, parseStyleCode, pictureFromPixels, readDesigns, readPicture, readyAir, reconstructConfig,
  splicePresetsIntoConfig, unpackPicture, updateAir, validateStyleCode, type AirDesign, type BladeConfig, type PresetEntry,
} from '../src/index.js';
import { missingLetters } from '../src/air/letters.js';
import { MAX_COLORS, pictureFromNumbers, pictureNumbers } from '../src/air/picture.js';

const RED = { r: 255, g: 0, b: 0 };
const BLUE = { r: 0, g: 0, b: 255 };
const BASE: BladeConfig = {
  baseColor: { r: 0, g: 140, b: 255 }, clashColor: { r: 255, g: 255, b: 255 }, lockupColor: { r: 255, g: 200, b: 50 },
  blastColor: { r: 255, g: 255, b: 200 }, style: AIR_STYLE, ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 500, shimmer: 0, ledCount: 144,
};
const words = (text: string, more: Partial<AirDesign> = {}): BladeConfig => ({ ...BASE, air: { show: 'words', text, ...more } });
/** Four by three: red and blue, with a hole in the middle. */
const FLAG = packPicture([1, 1, 1, 1, 0, 1, 2, 0, 2, 2, 2, 2], 4, 3, [RED, BLUE]);
const code = (config: BladeConfig) => generateStyleCode(config, { comments: false });
const bare = (text: string) => text.replace(/\s+/g, '');
const preset = (config: BladeConfig, name: string): PresetEntry => {
  const styleCode = code(config);
  return { presetName: name, fontName: 'font', styleCodes: [styleCode], design: designComment(config, styleCode) };
};
const HARDWARE = {
  boardType: 'proffieboard_v3' as const, numBlades: 1, numButtons: 2, volume: 1000, clashThresholdG: 3, enableSerial: false,
  bladeConfig: [{ type: 'ws281x' as const, ledCount: 144, pin: 'bladePin' }],
} as unknown as Omit<Parameters<typeof buildConfigFile>[0], 'presets'>;

describe('the dots of a picture', () => {
  it.each([[0, 1], [2, 3], [3, 4], [4, 5], [15, 16]])('with %i colors come back as they went in', (colors, kinds) => {
    const [columns, rows] = [13, 7];
    const dots = Array.from({ length: columns * rows }, (_, i) => (i * 5 + (i >> 3)) % (colors === 0 ? 2 : kinds));
    const palette = Array.from({ length: colors }, (_, i) => ({ r: i * 17, g: 255 - i, b: i }));
    const picture = packPicture(dots, columns, rows, palette);
    expect([...unpackPicture(picture)]).toEqual(dots);
    expect(pictureFromNumbers([columns, rows, colors, ...pictureNumbers(picture)])).toEqual(picture);
    expect(readPicture(JSON.parse(JSON.stringify(picture)))).toEqual(picture);
  });

  it('refuses what is not a picture', () => {
    for (const bad of [null, 'x', {}, { ...FLAG, columns: 0 }, { ...FLAG, rows: 1.5 }, { ...FLAG, columns: 4000 }, { ...FLAG, dots: '<b>' },
      { ...FLAG, colors: [{ r: 300, g: 0, b: 0 }] }, { ...FLAG, colors: Array(MAX_COLORS + 1).fill(RED) }]) {
      expect(readPicture(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('keeps the shape and the main colors of a photo', () => {
    // Left half red, right half blue, a dark band along the hilt.
    const [width, height] = [40, 20];
    const data = Array.from({ length: width * height }, (_, i) => {
      const [x, y] = [i % width, Math.floor(i / width)];
      return y < 5 ? [2, 2, 2] : x < 20 ? [250, 5, 0] : [0, 0, 240];
    }).flat();
    const picture = pictureFromPixels({ data, width, height }, 8, 4, 3);
    const dots = unpackPicture(picture);
    const at = (column: number, row: number) => picture.colors[dots[column * 4 + row]! - 1];
    expect(at(0, 0)).toBeUndefined();
    expect(at(1, 2)!.r).toBeGreaterThan(200);
    expect(at(6, 2)!.b).toBeGreaterThan(200);
    expect(picture.colors.length).toBeLessThanOrEqual(3);
  });

  it('finds the drawing on white paper and on a dark wall', () => {
    const drawing = (ink: number, paper: number) => ({
      data: Array.from({ length: 100 }, (_, i) => Array<number>(3).fill(i % 10 === 4 ? ink : paper)).flat(), width: 10, height: 10,
    });
    const line = Array.from({ length: 100 }, (_, i) => (Math.floor(i / 10) === 4 ? 1 : 0));
    expect([...unpackPicture(pictureFromPixels(drawing(20, 240), 10, 10, 0, 'dark'))]).toEqual(line);
    expect([...unpackPicture(pictureFromPixels(drawing(240, 20), 10, 10, 0, 'bright'))]).toEqual(line);
  });
});

describe('a picture bent for the swing', () => {
  /** Where a dot of the picture ends up in the photo, as the camera sees it. */
  const inThePhoto = (columns: number, rows: number, degrees: number, column: number, row: number) => {
    const angle = (((column + 0.5) / columns - 0.5) * degrees * Math.PI) / 180;
    const r = 0.25 + 0.25 + ((row + 0.5) / rows) * 0.73;
    return [r * Math.sin(angle), r * Math.cos(angle)] as const;
  };

  it('comes out as it was: a disc stays round and a square straight', () => {
    const size = 200;
    const draw = (at: (x: number, y: number) => boolean) => ({
      data: Uint8Array.from({ length: size * size * 3 }, (_, i) => (at(Math.floor(i / 3) % size, Math.floor(i / 3 / size)) ? 255 : 0)), width: size, height: size,
    });
    const shape = (at: (x: number, y: number) => boolean) => {
      const { picture, degrees } = bentPicture(draw(at), 0, 'bright', 25, 98);
      const dots = unpackPicture(picture);
      const lit = [...dots].flatMap((dot, i) => (dot ? [inThePhoto(picture.columns, picture.rows, degrees, Math.floor(i / picture.rows), i % picture.rows)] : []));
      const span = (k: 0 | 1) => Math.max(...lit.map((p) => p[k])) - Math.min(...lit.map((p) => p[k]));
      return { lit, wide: span(0), high: span(1) };
    };
    const disc = shape((x, y) => Math.hypot(x - 100, y - 100) < 80);
    expect(disc.wide / disc.high).toBeCloseTo(1, 1);
    const square = shape((x, y) => Math.abs(x - 100) < 80 && Math.abs(y - 100) < 80);
    expect(square.wide / square.high).toBeCloseTo(1, 1);
    // As wide at the bottom as at the top.
    const middle = (Math.max(...square.lit.map((p) => p[1])) + Math.min(...square.lit.map((p) => p[1]))) / 2;
    const width = (part: ReadonlyArray<readonly [number, number]>) => Math.max(...part.map((p) => p[0]));
    expect(width(square.lit.filter((p) => p[1] < middle)) / width(square.lit.filter((p) => p[1] > middle))).toBeCloseTo(1, 1);
  });

  it('stays within what a saber can swing and keep, however wide it is', () => {
    for (const [width, height] of [[400, 20], [20, 400], [100, 100]] as const) {
      const { picture, degrees } = bentPicture({ data: new Uint8Array(width * height * 3).fill(200), width, height }, 15, 'bright', 25, 98);
      expect(degrees).toBeLessThanOrEqual(160);
      expect(readPicture(picture)).toEqual(picture);
      expect(readyAir({ show: 'picture', picture, pictureDegrees: degrees }).naturalDegrees).toBe(degrees);
      expect(airBytes({ show: 'picture', picture })).toBeLessThan(6500);
    }
  });

  it('leaves white paper out when the drawing is dark', () => {
    const { picture } = bentPicture({ data: new Uint8Array(300).fill(255).fill(0, 120, 150), width: 10, height: 10 }, 0, 'dark', 25, 98);
    const lit = unpackPicture(picture).reduce((sum, dot) => sum + dot, 0);
    expect(lit).toBeGreaterThan(0);
    expect(lit).toBeLessThan(picture.columns * picture.rows * 0.3);
  });
});

describe('what a design asks for', () => {
  it('fills in everything that is left out', () => {
    const ready = readyAir(undefined);
    expect(ready.text).toBe('HELLO THERE');
    expect(ready).toMatchObject({ to: 98, mirror: false, fill: 'color', degrees: 130 });
    expect(readyAir({ show: 'words', text: 'HI' })).toMatchObject({ from: 40, to: 98 });
  });

  it('gives a short word a small swing and a long one a wide one', () => {
    const wide = (text: string) => readyAir({ show: 'words', text }).degrees;
    expect(wide('HI')).toBeLessThan(wide('KYBER'));
    expect(wide('KYBER')).toBeLessThanOrEqual(wide('MAY THE FORCE'));
  });

  it('starts a long text higher up instead of squeezing its letters flat', () => {
    const [short, long] = ['YODA', 'HELLO THERE'].map((text) => readyAir({ show: 'words', text }));
    expect(long!.from).toBeGreaterThan(short!.from);
    expect(long!.degrees / long!.naturalDegrees).toBeGreaterThan(0.5);
    // Someone's own choice stays.
    expect(readyAir({ show: 'words', text: 'HELLO THERE', from: 20 }).from).toBe(20);
  });

  it('survives nonsense from a file', () => {
    for (const bad of [5, 'x', [], { show: 'picture' }, { show: 'words', text: 7 }, { degrees: Infinity, from: 90, to: 3, letters: 'x', fill: 'y' }]) {
      const ready = readyAir(bad);
      expect(ready.to - ready.from).toBeGreaterThanOrEqual(15);
      expect(ready.degrees).toBeGreaterThanOrEqual(20);
      expect(validateStyleCode(code({ ...BASE, air: bad as AirDesign })).errors).toEqual([]);
    }
  });

  it('is a dark blade without a text', () => {
    expect(bare(code(words('  ')))).toContain('StylePtr<Layers<Black,');
    expect(code(words(''))).not.toContain('AirPicture');
  });

  it('knows which letters it has', () => {
    expect(missingLetters('Hello, THERE! 1977 ♥')).toEqual([]);
    expect(missingLetters('日本').length).toBeGreaterThan(0);
  });
});

describe('the code for the saber', () => {
  it('lights the word up in one color, two, a rainbow or another style', () => {
    expect(bare(code(words('HI')))).toMatch(/Layers<Layers<Black,AlphaL<Rgb<0,140,255>,InTheAirF<AirPicture<\d+,64,0,[\d,]+>,\d+,40,98,0,1>>>/);
    expect(bare(code({ ...words('HI', { fill: 'two' }), gradientEnd: RED }))).toMatch(/AlphaL<Mix<AcrossTheAirF<\d+,0>,Rgb<0,140,255>,Rgb<255,0,0>>,InTheAirF</);
    expect(bare(code(words('HI', { fill: 'rainbow', mirror: true })))).toMatch(/AlphaL<RotateColorsX<Scale<AcrossTheAirF<\d+,1>,.*Rgb<255,0,0>>,InTheAirF</);
    expect(bare(code(words('HI', { fill: 'style', fillStyle: 'fire' })))).toMatch(/AlphaL<StyleFire<.*InTheAirF</);
    // Itself in itself would never end.
    expect(bare(code(words('HI', { fill: 'style', fillStyle: AIR_STYLE })))).toMatch(/AlphaL<Rgb<0,140,255>,InTheAirF</);
  });

  it('gives a picture its own colors', () => {
    expect(bare(code({ ...BASE, air: { show: 'picture', picture: FLAG, degrees: 60, from: 30, to: 90 } })))
      .toContain('Layers<Black,InTheAirL<AirPicture<4,3,2,16711680,255,11179093>,60,30,90,0,1>>'.replace('11179093', String(pictureNumbers(FLAG)[2])));
  });

  it('works as a layer and as a reaction', () => {
    const layered = bare(code({
      ...BASE, style: 'stable',
      layers: [{ id: 'a', kind: 'air', color: RED, strength: 50, from: 0, to: 100, softness: 0, air: { show: 'words', text: 'HI' } }],
    }));
    expect(layered).toMatch(/AlphaL<AlphaL<Rgb<255,0,0>,InTheAirF<AirPicture<.*?>,\d+,40,98,0,1>>,Int<16384>>/);
    expect(layered).not.toContain('Black,AlphaL<Rgb<255,0,0>,InTheAirF');
    const asStyle = bare(code({
      ...words('HI'), style: 'stable',
      layers: [{ id: 'a', kind: 'style', style: AIR_STYLE, color: RED, strength: 100, from: 0, to: 100, softness: 0 }],
    }));
    expect(asStyle).toMatch(/,AlphaL<Rgb<255,0,0>,InTheAirF</);
  });

  it('waits for a blast in the dark, without flashes, unless every swing paints', () => {
    const looks = { effectLooks: { clash: 'fracture', blast: 'ricochet', stab: 'burnIn' }, unstableKylo: true };
    for (const more of [{}, looks]) {
      const waiting = bare(code({ ...words('HI'), ...more }));
      expect(waiting).not.toMatch(/BlastL|SimpleClashL|EFFECT_CLASH|EFFECT_BLAST|EFFECT_STAB/);
      // What you hold down on purpose still shows.
      expect(waiting).toContain('LOCKUP_NORMAL');
    }
    const always = bare(code(words('HI', { starts: 'swing' })));
    expect(always).toMatch(/InTheAirF<AirPicture<.*?>,\d+,40,98,0,0>/);
    expect(always).toMatch(/BlastL<.*SimpleClashL</);
    // Over another style, that style keeps its flashes.
    const layer = { id: 'a', kind: 'air' as const, color: RED, strength: 100, from: 0, to: 100, softness: 0, air: { show: 'words' as const, text: 'HI' } };
    expect(bare(code({ ...BASE, style: 'stable', layers: [layer] }))).toMatch(/InTheAirF<AirPicture<.*?>,\d+,40,98,0,1>.*BlastL<.*SimpleClashL</);
  });

  it('passes the checker in Live code and the validator, laid out or not', () => {
    const designs = [words('HELLO THERE'), words('HI', { fill: 'rainbow' }), words('HI', { fill: 'two' }), { ...BASE, air: { show: 'picture' as const, picture: FLAG } }];
    for (const design of designs) {
      for (const text of [code(design), formatCode(code(design)), generateStyleCode(design, { minified: true, comments: false })]) {
        expect(checkCode(text).problems).toEqual([]);
        const { errors, warnings } = validateStyleCode(text);
        expect([...errors, ...warnings]).toEqual([]);
      }
      expect(bare(formatCode(code(design)))).toBe(bare(code(design)));
    }
  });

  it('keeps the dots in rows, not one number to a line', () => {
    for (const text of [code(words('HELLO THERE')), formatCode(code(words('HELLO THERE')))]) expect(text.split('\n').length).toBeLessThan(220);
  });

  it('says in Live code what is wrong with a picture', () => {
    const say = (text: string) => checkCode(text).problems.map((p) => p.message).join(' ');
    const wrap = (picture: string) => `StylePtr<Layers<Black,AlphaL<Red,InTheAirF<${picture}>>>>()`;
    expect(say(wrap('AirPicture<8,8,0,1,2>'))).toBe('');
    expect(say(wrap('AirPicture<8,8,0,1>'))).toContain('takes 2 numbers after those three, this has 1');
    expect(say(wrap('AirPicture<8,8,0,1,Red>'))).toContain('plain whole numbers');
    expect(say(wrap('Red'))).toContain('a picture for the air');
    expect(say('StylePtr<AlphaL<Red,AcrossTheAirF>>()')).toContain('needs < > after it');
  });

  it('has a ready piece for Live code that works', () => {
    const piece = CODE_SNIPPETS.find((s) => s.id === 'air')!;
    expect(checkCode(`StylePtr<Layers<Blue,${piece.code}>>()`).problems).toEqual([]);
  });

  it('counts the room of its dots', () => {
    const [small, big] = [words('HI'), words('MAY THE FORCE', { degrees: 160 })];
    const costs = (list: BladeConfig[]) => flashCostOfStyles(list.map(code));
    expect(airBytes(big.air)).toBe(200 * 64 / 8);
    expect(costs([big]) - costs([small])).toBeCloseTo(airBytes(big.air) - airBytes(small.air), -2);
  });
});

describe('config.h', () => {
  const three = [preset(words('HELLO'), 'one'), preset(words('THERE'), 'two'), preset({ ...BASE, air: { show: 'picture', picture: FLAG } }, 'three')];

  it('brings the templates once and each picture once', () => {
    const file = buildConfigFile({ ...HARDWARE, presets: [...three, preset(words('HELLO', { fill: 'rainbow' }), 'four')] });
    expect(file.match(/class KyberAir \{/g)).toHaveLength(1);
    expect(file.match(/struct AirPicture\d+ : AirPicture</g)).toHaveLength(3);
    expect(file.match(/InTheAirF<\s*AirPicture1,/g)).toHaveLength(2);
    // Before they are used.
    expect(file.indexOf('class InTheAirF')).toBeLessThan(file.indexOf('Preset presets[]'));
    expect(file.indexOf('#ifdef CONFIG_PRESETS')).toBeLessThan(file.indexOf('class KyberAir'));
  });

  it('stays as it was without them', () => {
    expect(buildPresetsArray([preset({ ...BASE, style: 'stable' }, 'plain')])).toMatch(/^Preset presets/);
  });

  it('brings them for a layer on any blade', () => {
    const layered = code({ ...BASE, style: 'stable', layers: [{ id: 'a', kind: 'air', color: RED, strength: 100, from: 0, to: 100, softness: 0 }] });
    const text = buildPresetsArray([{ presetName: 'a', fontName: 'f', styleCodes: ['StylePtr<Black>()', layered] }]);
    expect(text).toContain('class KyberAir {');
    expect(text).toContain('StylePtr<Black>(),');
  });

  it('replaces its own block in a config that has one', () => {
    const file = buildConfigFile({ ...HARDWARE, presets: three });
    const again = splicePresetsIntoConfig(file, three);
    expect(again).toBe(file);
    const without = splicePresetsIntoConfig(file, [preset({ ...BASE, style: 'stable' }, 'plain')]);
    expect(without).not.toContain('KyberAir');
    expect(without).not.toContain('AirPicture');
    expect(without).toContain('BladeConfig blades[]');
  });

  it('gives each design back', () => {
    const { code: text, designFor } = readDesigns(buildConfigFile({ ...HARDWARE, presets: three }));
    expect(text).not.toContain('class KyberAir');
    const styles = [...text.matchAll(/StylePtr<[\s\S]*?>\(\)/g)].map((m) => m[0]);
    expect(styles).toHaveLength(3);
    expect(styles.map((s) => (designFor(s) as BladeConfig).air)).toEqual([
      { show: 'words', text: 'HELLO' }, { show: 'words', text: 'THERE' }, { show: 'picture', picture: FLAG },
    ]);
  });
});

describe('code without its design', () => {
  const back = (config: BladeConfig) => reconstructConfig(parseStyleCode(code(config)).ast!);

  it('comes back as the picture of the word', () => {
    const design = back({ ...words('HI', { mirror: true, fill: 'two', from: 30, to: 80 }), baseColor: RED, gradientEnd: BLUE });
    expect(design).toMatchObject({ style: AIR_STYLE, baseColor: RED, gradientEnd: BLUE, air: { show: 'picture', fill: 'two', mirror: true, from: 30, to: 80, starts: 'blast' } });
    expect(back(words('HI', { starts: 'swing' })).air).toMatchObject({ starts: 'swing' });
    expect(design.air!.picture).toEqual(readyAir({ show: 'words', text: 'HI', from: 30, to: 80 }).picture);
  });

  it('keeps the colors of a picture', () => {
    expect(back({ ...BASE, air: { show: 'picture', picture: FLAG } }).air).toMatchObject({ show: 'picture', picture: FLAG });
  });
});

describe('designs with the style this replaced', () => {
  const imageData = Array.from({ length: 24 * 16 }, (_, i) => (i % 24 < 12 ? [255, 0, 0] : [0, 0, 255])).flat();
  const old: BladeConfig = { ...BASE, style: 'imageScroll', imageData, imageWidth: 24, imageHeight: 16, scrollSpeed: 12, scrollDirection: 'left-to-right' };

  it('still export their picture', () => {
    expect(bare(code(old))).toContain('InTheAirL<AirPicture<24,16,2,');
    expect(checkCode(code(old)).problems).toEqual([]);
  });

  it('open in today’s form and make the same code', () => {
    const now = updateAir(old);
    expect(now.style).toBe(AIR_STYLE);
    expect(now.imageData).toBeUndefined();
    expect(code(now)).toBe(code(old));
    expect(updateAir(now)).toBe(now);
  });

  it('read a picture that went through JSON as a byte array', () => {
    const bytes = JSON.parse(JSON.stringify(new Uint8Array(imageData)));
    expect(code({ ...old, imageData: bytes })).toBe(code(old));
  });

  it('open without a picture too', () => {
    const empty = { ...BASE, style: 'imageScroll' };
    expect(updateAir(empty).style).toBe(AIR_STYLE);
    expect(validateStyleCode(code(empty)).errors).toEqual([]);
  });
});
