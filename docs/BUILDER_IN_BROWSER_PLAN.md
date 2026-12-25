# A builder inside the app

**Status (2026-12-25):** the first test passed on Ken's Mac. Nothing has run in a browser or on a saber yet.

The idea: the visitor's own browser makes the software for the saber. No server, no account, no bill, and nobody's settings leave their computer. The alternative is [`BUILDER_ONLINE_PLAN.md`](BUILDER_ONLINE_PLAN.md).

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

## Which devices could do what

From the browsers' own support lists, not tried unless it says so.

| | Design | Build | Put it on the saber |
| --- | --- | --- | --- |
| Mac, Chrome | yes | likely | yes, worked on 2026-12-25 |
| Windows, Chrome or Edge | yes | likely | should. Needs `proffie-dfu-setup` once |
| Linux, Chromebook, Chrome | yes | likely | should. Linux needs a udev rule once |
| Android, Chrome | yes | depends on the phone's memory | should, with a USB cable. Not tried |
| Firefox on a computer | yes | likely | no USB writing. It can talk to the saber since version 151 |
| Safari on a Mac | yes | likely | no |
| iPhone, iPad, any browser | yes | uncertain | no |

Where it says no, the browser doesn't let any website do it. There the app should hand the design over: a link or a code to scan that opens it in Chrome on a computer or an Android phone.

Sources: [WebUSB](https://developer.mozilla.org/en-US/docs/Web/API/USB), [Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Serial), [folder access](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker).

## The compiler for the browser

[`@silinx/clang-arm`](https://github.com/pmnmalo/clang-arm) 22.1.0-6 is clang and its linker for the browser, with libraries for exactly our chip type (Cortex-M4 with its number unit). 28 MB to download, 111 MB unpacked. It is one person's project, a month old. Good for a test; for visitors we should build our own copy from LLVM's source on GitHub.

## Steps

1. Run that compiler with ProffieOS, first in Node, then in Chrome. Decides: does it work, how long, how much memory, how big is the result really.
2. Put one such build on the gray saber and compare: every blade, sounds, taps, and how smoothly it runs. Clang's software has never run on a saber.
3. Our own copy of the compiler, built by GitHub. Everything the visitor's browser needs is kept after the first time.
4. The one button uses it. The size estimate (`flashCost.ts`) is measured again for clang.
5. The hand-over for browsers without USB, and tests on Windows, Android and Linux.

If step 1 or 2 fails, the online builder stays the way to go. Everything else around the button is the same for both.

To keep an eye on: GitHub Pages has a soft limit of 100 GB a month, about 3,500 first visits to the button at 28 MB each. The licenses of clang and its libraries go on the credits page; ProffieOS stays GPL 3.

## The recipe

Taken from the usual build's commands, for clang:

- Left out: `-flto -fdevirtualize-at-ltrans -mslow-flash-data -fsingle-precision-constant -felide-constructors`
- Added: `--target=thumbv7em-none-eabihf -Oz -fshort-enums -Xclang -cl-single-precision-constant`
- So that numbers have the same type names as with GCC, or parts made by the two don't fit together: `-U__UINT32_TYPE__ "-D__UINT32_TYPE__=long unsigned int" -U__INT32_TYPE__ "-D__INT32_TYPE__=long int"`
- `cmsis_gcc.h`, `__set_FPSCR`: `"vfpcc"` becomes `"cc"`
- `styles/rgb.h`, `Rgba16`: `RGBA_um_nod(Color16(R, G, B), false, A >> 1)` has one argument too many; take out `false`. A slip in ProffieOS 7.12 that GCC only reports when the template is used.

Only `ProffieOS.ino.cpp` changes with a design. The other 29 files and ST's library can be made beforehand.
