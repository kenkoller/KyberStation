// ─── Named colors ───
// The values ProffieOS uses, which often differ from the web colors of the
// same name: they are tuned for LEDs. Codegen runs without its sibling packages,
// so this is a copy of template-eval's table; tests/namedColors.test.ts compares
// the two.

const PROFFIEOS_COLORS: Record<string, readonly [number, number, number]> = {
  AliceBlue: [223, 239, 255], Aqua: [0, 255, 255], Aquamarine: [55, 255, 169],
  Azure: [223, 255, 255], BLACK: [0, 0, 0], BLUE: [0, 0, 255], Bisque: [255, 199, 142],
  Black: [0, 0, 0], BlanchedAlmond: [255, 213, 157], Blue: [0, 0, 255], CYAN: [0, 255, 255],
  Chartreuse: [55, 255, 0], Coral: [255, 55, 19], Cornsilk: [255, 239, 184], Cyan: [0, 255, 255],
  DarkOrange: [255, 68, 0], DeepPink: [255, 0, 75], DeepSkyBlue: [0, 135, 255],
  DodgerBlue: [2, 72, 255], FloralWhite: [255, 244, 223], Fuchsia: [255, 0, 255],
  GREEN: [0, 255, 0], GhostWhite: [239, 239, 255], Green: [0, 255, 0], GreenYellow: [108, 255, 6],
  HoneyDew: [223, 255, 223], HotPink: [255, 36, 118], Ivory: [255, 255, 223],
  LavenderBlush: [255, 223, 233], LemonChiffon: [255, 244, 157], LightCyan: [191, 255, 255],
  LightPink: [255, 121, 138], LightSalmon: [255, 91, 50], LightYellow: [255, 255, 191],
  Lime: [0, 255, 0], MAGENTA: [255, 0, 255], Magenta: [255, 0, 255], MintCream: [233, 255, 244],
  MistyRose: [255, 199, 193], Moccasin: [255, 199, 119], NavajoWhite: [255, 187, 108],
  Orange: [255, 97, 0], OrangeRed: [255, 14, 0], PapayaWhip: [255, 221, 171],
  PeachPuff: [255, 180, 125], Pink: [255, 136, 154], RED: [255, 0, 0], Red: [255, 0, 0],
  SeaShell: [255, 233, 219], Snow: [255, 244, 244], SpringGreen: [0, 255, 55],
  SteelBlue: [14, 57, 118], Tomato: [255, 31, 15], WHITE: [255, 255, 255], White: [255, 255, 255],
  YELLOW: [255, 255, 0], Yellow: [255, 255, 0],
};

// Names from other tools and older imports. ProffieOS has no such colors.

const OTHER_COLORS: Record<string, readonly [number, number, number]> = {
  Purple: [128, 0, 128], Brown: [165, 42, 42], Gray: [128, 128, 128], Grey: [128, 128, 128],
  Silver: [192, 192, 192], Gold: [255, 215, 0], LimeGreen: [0, 255, 0], Maroon: [128, 0, 0],
  Navy: [0, 0, 128], Olive: [128, 128, 0], Teal: [0, 128, 128], Crimson: [220, 20, 60],
  Salmon: [250, 128, 114], Violet: [238, 130, 238], Indigo: [75, 0, 130],
  Turquoise: [64, 224, 208], Amber: [255, 191, 0], ForestGreen: [34, 139, 34],
  LightSkyBlue: [135, 206, 250], PaleGreen: [152, 251, 152], RoyalBlue: [65, 105, 225],
  MossGreen: [138, 154, 91], ElectricPurple: [127, 0, 255], ElectricViolet: [71, 0, 255],
  ElectricLime: [156, 255, 0], CyberYellow: [255, 168, 0], CanaryYellow: [255, 221, 0],
  Flamingo: [255, 80, 154], VividViolet: [90, 0, 255], PsychedelicPurple: [186, 0, 255],
  HotMagenta: [255, 0, 156], BrutalPink: [255, 0, 128], NeonRose: [255, 0, 55],
  VividRaspberry: [255, 0, 38], HaltRed: [255, 0, 19], MoltenCore: [255, 24, 0],
  SafetyOrange: [255, 33, 0], OrangeJuice: [255, 55, 0], ImperialYellow: [255, 115, 0],
  SchoolBus: [255, 176, 0], SuperSaiyan: [255, 186, 0], Star: [255, 201, 0], Lemon: [255, 237, 0],
  ElectricBanana: [246, 255, 0], BusyBee: [231, 255, 0], ZeusBolt: [219, 255, 0],
  LimeZest: [186, 255, 0], Limoncello: [135, 255, 0], CathodeGreen: [0, 255, 22],
  MintyParadise: [0, 255, 128], PlungePool: [0, 255, 156], VibrantMint: [0, 255, 201],
  MasterSwordBlue: [0, 255, 219], BrainFreeze: [0, 219, 255], BlueRibbon: [0, 33, 255],
  RareBlue: [0, 13, 255], OverdueBlue: [13, 0, 255], ViolentViolet: [55, 0, 255],
};

/** Every known name as an RGB color. */
export const NAMED_COLORS: Readonly<Record<string, { r: number; g: number; b: number }>> = Object.fromEntries(
  Object.entries({ ...OTHER_COLORS, ORANGE: PROFFIEOS_COLORS.Orange!, PURPLE: OTHER_COLORS.Purple!, ...PROFFIEOS_COLORS })
    .map(([name, [r, g, b]]) => [name, { r, g, b }]),
);
