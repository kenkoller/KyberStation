# A builder inside the app

**Status (2026-12-26): built into the app** (`apps/web/lib/install/browser/`) and used on a real saber from the page. Everything for the live site is ready on this computer, nothing is online yet: "Going live" below. What it took and what is left: "In the app" below.

Before that, a test page on Ken's Mac built the 15-preset deck by itself, in 15 seconds. That first file had two faults and would not have started a saber ([what they were](OWN_COMPILER_PLAN.md)). They are cured, and the new one runs on the gray saber since 2026-12-25, faster than the usual software when built for speed.

The idea: the visitor's own browser makes the software for the saber. No server, no account, no bill, and nobody's settings leave their computer. The alternative is [`BUILDER_ONLINE_PLAN.md`](BUILDER_ONLINE_PLAN.md). How we get a faster compiler of our own: [`OWN_COMPILER_PLAN.md`](OWN_COMPILER_PLAN.md).

## What was tested

ProffieOS is made for the GCC compiler, which nobody seems to have made run in a browser. Clang does run there. So: can clang build ProffieOS 7.12 for a V3 board? Tested with the Mac's own clang 21, joined by GCC's linker.

It can, with two one-line changes (below). All four decks compile:

| Deck | Usual build | Clang, smallest setting | With identical functions merged (estimate) | Time | Memory |
| --- | --- | --- | --- | --- | --- |
| 15 showpieces | 273 KB | 328 KB | 309 KB | 5 s | 0.4 GB |
| feature test | 288 KB | 350 KB | 331 KB | 6 s | 0.4 GB |
| 46 presets | 344 KB | 425 KB | 394 KB | 8 s | 0.5 GB |
| 99 designs | 448 KB | does not fit, 62 KB too much | probably still too big | 13 s | 0.8 GB |

A V3 holds 508 KB. A V2 holds 262 KB and was not tested; it will hold fewer presets than with the usual build. Times are for this Mac without a browser; in a browser it will be slower.

## In a real browser page

`@silinx/clang-arm` in a page (Chromium 156, a worker), the 15 showpieces:

- First build 14.8 s, the next one 11.5 s, joining 0.1 s. The builder on the same Mac takes 20 s.
- **305 KB** (303 before the cure), 11% more than the usual build. Its linker merges identical functions (`--icf=safe`).
- To download once: the compiler 16 to 20 MB compressed, ProffieOS and the board's files 1 MB, the parts made beforehand 1.7 MB.
- Memory: about 1.3 GB for the whole program in Node, most of it the compiler itself. Too much for many phones; not tried on one.
- Bigger decks, measured later the same day in Node: 46 presets 13 s and 389 KB, 99 designs 19 to 22 s and 506 KB. **All fit**, the last one with 1.7 KB to spare.
- Safari's engine by itself builds the 15 showpieces as well, in 10 s with 1.2 GB.

What had to be solved:

- **78 s became 15 s** by fixing the wrapper around the compiler (`WriteStream.write` in `bundle.js`): it copied the whole output file at every small write. Growing by doubling cures it.
- The board's library (`libstm32l452.a`) can only be read by GCC. It is made once by GCC without `-flto`, together with the 29 other files.
- Two routines that write to flash can land in `.rodata2`, at address 0, and would probably crash the saber at start. The memory map now refuses such a build (`ASSERT`), and also a start-up block that isn't 1,024 bytes.
- The memory map needs `SRAM2` declared, and `. = ADDR(.boot) + 1024` in place of `. = 1024` (the same for 460 and 512 in `.text`).
- The start-up block (first 1,024 bytes) is the same in every deck, and since the cure also in the browser's.
- `objcopy` doesn't work there; reading the parts out of the joined file is a few lines (`elf.mjs`).

The test's files are in `backups/browser-builder-2026-12-25` of the main checkout (not in git).

## In the app

"Put it on my saber" builds in the browser when the site has the files for the saber's board. Checked on 2026-12-25:

- **The page makes the same bytes as Node**, for the 15 showpieces, the 46 presets and the 99 designs, at the same clock time. And Node makes the same bytes as the software that runs on the gray saber.
- **Times in the page**, on the same Mac: one preset 5 s, 15 presets 10 s, 46 presets 14 s, 99 designs 35 s (that one is built twice, because it doesn't fit when built for speed). The 46 presets fit built for speed, with 16 KB to spare.
- **The whole way** from the button to a saber that says what it runs, with the tests' pretend saber: also in the finished site, with its security rules and under `/KyberStation`, starting with an empty browser.
- **All 47 compile-check configs for a V3 pass clang**, and 32 varied ones were built completely, with every button layout. That found one more line to change: ProffieOS's screen code (`ssd1306.h`) marks two functions `override` that override nothing. GCC lets it pass.

Not done:

- A pack for the V2. Nobody here has one to try it on, so for a V2 the app shows the steps as before.
- Trying it in Firefox, Safari, Windows, Linux and on a phone.

### Going live

The files are too big for git (66 MB, 23 MB on the way to the visitor; GitHub Pages squeezes the big one by itself).

1. `scripts/browser-builder/make-pack.mjs` makes them. Build the compile-check configs with the old and the new pack and compare; a pack that makes other bytes has to run on a saber first.
2. Put them on a release of [kyberstation-compiler](https://github.com/kenkoller/kyberstation-compiler/releases). `fetch-pack.mjs --note <release> <folder>` writes down in `scripts/browser-builder/live-pack.json` which files they are.
3. `deploy.yml` fetches them before it builds the site and checks each one. If one is missing or differs, nothing is published and the site stays as it was.
4. The site's page `/licenses` names what we pass on, with the license texts in `apps/web/public/licenses`.

## Which devices could do what

From the browsers' own support lists, not tried unless it says so.

| | Design | Build | Put it on the saber |
| --- | --- | --- | --- |
| Mac, Chrome | yes | likely | yes, worked on 2026-12-25 |
| Windows, Chrome or Edge | yes | likely | should. Needs `proffie-dfu-setup` once |
| Linux, Chromebook, Chrome | yes | likely | should. Linux needs a udev rule once |
| Android, Chrome | yes | depends on the phone's memory | should, with a USB cable. Not tried |
| Firefox on a computer | yes | likely | no USB writing. It can talk to the saber since version 151 |
| Safari on a Mac | yes | likely, its engine does it | no |
| iPhone, iPad, any browser | yes | uncertain | no |

Where it says no, the browser doesn't let any website do it. There the app should hand the design over: a link or a code to scan that opens it in Chrome on a computer or an Android phone.

Sources: [WebUSB](https://developer.mozilla.org/en-US/docs/Web/API/USB), [Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Serial), [folder access](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker).

## The compiler for the browser

[`@silinx/clang-arm`](https://github.com/pmnmalo/clang-arm) 22.1.0-6 is clang and its linker for the browser, with libraries for exactly our chip type (Cortex-M4 with its number unit). 28 MB to download, 111 MB unpacked. It is one person's project, a month old. Good for a test; for visitors we should build our own copy from LLVM's source on GitHub.

## Steps

1. Run that compiler with ProffieOS, first in Node, then in a browser. **Done.** Open: a phone.
2. Put one such build on the gray saber and compare: every blade, sounds, taps, and how smoothly it runs. Clang's software has never run on a saber.
3. Our own copy of the compiler: [`OWN_COMPILER_PLAN.md`](OWN_COMPILER_PLAN.md).
4. The one button uses it. The size estimate (`flashCost.ts`) is measured again for clang.
5. The hand-over for browsers without USB, and tests on Windows, Android and Linux.

If step 1 or 2 fails, the online builder stays the way to go. Everything else around the button is the same for both.

To keep an eye on: GitHub Pages has a soft limit of 100 GB a month, about 4,000 first visits to the button at 23 MB each.

## The recipe

Taken from the usual build's commands, for clang:

- Left out: `-flto -fdevirtualize-at-ltrans -mslow-flash-data -fsingle-precision-constant -felide-constructors`
- Added: `--target=thumbv7em-none-eabihf -Oz -fshort-enums -Xclang -cl-single-precision-constant`
- So that numbers have the same type names as with GCC, or parts made by the two don't fit together: `-U__UINT32_TYPE__ "-D__UINT32_TYPE__=long unsigned int" -U__INT32_TYPE__ "-D__INT32_TYPE__=long int"`
- `cmsis_gcc.h`, `__set_FPSCR`: `"vfpcc"` becomes `"cc"`
- `styles/rgb.h`, `Rgba16`: `RGBA_um_nod(Color16(R, G, B), false, A >> 1)` has one argument too many; take out `false`. A slip in ProffieOS 7.12 that GCC only reports when the template is used.

Only `ProffieOS.ino.cpp` changes with a design. The other 29 files and ST's library can be made beforehand.
