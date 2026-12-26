# Our own compiler for the browser

**Status (2026-12-25): started.** GitHub builds four versions of the compiler in [kyberstation-compiler](https://github.com/kenkoller/kyberstation-compiler) (step 2 and part of 3). Our own shell runs (part of step 4). A browser-built deck runs on the gray saber since 2026-12-25 (step 0): all 15 presets load, light and take a tap, and built for speed it runs faster than the usual software (see "How fast it runs on the saber"). Ken tried the fast one by hand the same day: it feels right. Step 0 is done. The app builds in the browser with the test version of the compiler since the same day; ours takes its place when it is ready (`make-pack.mjs` takes any compiler). This follows on from [`BUILDER_IN_BROWSER_PLAN.md`](BUILDER_IN_BROWSER_PLAN.md), where a browser page built a whole deck with somebody else's copy of clang.

"Our own" means our own edition of clang and its linker lld, not a compiler written from scratch. Clang is free to change and to pass on. We take its source, leave out what a saber never needs, tune it for speed, and wrap it in a small shell of our own that behaves the same in every browser.

## What it should reach

| | Today's test version | Goal |
| --- | --- | --- |
| 15 presets, on Ken's Mac | 9 to 10 s | 5 to 6 s |
| 99 designs, on Ken's Mac | 19 to 22 s | 10 to 12 s |
| To download the first time | 20 MB, plus 3 MB of ProffieOS and board files | 8 MB, plus 3 MB |
| Most memory used, 15 presets | 1.2 GB (Safari's engine), 1.4 GB (Chrome's) | under 0.7 GB |
| Works in | Chrome's and Safari's engines | those and Firefox's, on every system below |
| Result | 11% bigger than the usual build | no bigger than that |

The time goals have a floor. The same work as a normal Mac program, with the Mac's own clang, takes 3.3 s for 15 presets and 6.9 s for 99 designs. A browser version will not get below that by tuning alone.

## What was measured for this plan

All on 2026-12-25, on an M1 Max on mains power that was also busy with other things. Good enough to choose a direction, not to promise seconds.

**It runs in Safari's engine.** Tried in the engine by itself (JavaScriptCore), not in a Safari window: 9.9 s, a result of the same size. Firefox's engine is not tried; it isn't on this Mac.

**All decks fit.** With the browser's own linker: 15 presets 305 KB, 46 presets 389 KB, 99 designs 506 KB of the V3's 508 KB (507,904 bytes). The last one fits with 1.7 KB to spare. The earlier "does not fit" was with GCC's linker, which can't merge identical functions.

**Most of the compiler is never used.** It has 117,868 functions, 57 MB. Five very different decks used 23,412 of them, 15.5 MB, and nearly the same ones each time:

| Deck | Functions used | Not used by the decks before it |
| --- | --- | --- |
| 15 showpieces | 23,391 | |
| 46 presets | 23,398 | 11 |
| 11 simple ones | 23,255 | 4 |
| feature test | 23,390 | 0 |
| 99 designs | 23,358 | 6 |

**A cut-down copy works, but cutting alone is not safe.** With everything unused by the first three decks emptied out:

- The file went from 66 MB to 25 MB, and from 20 MB to 8 MB compressed.
- The 15 showpieces came out the same, byte for byte (apart from the date and time written into it).
- Safari's engine needed 0.9 GB in place of 1.2 GB, Chrome's 1.2 GB in place of 1.4 GB.
- It was not faster in Chrome's engine (9.1 s, before 9.2 s). In Safari's it took 8.4 s, before 9.9 s.
- **The 99 designs stopped with an error**, because they needed six functions that were gone. It stopped; it did not make a wrong file. So the rest must stay within reach (see "Two parts").

**Where the 9 seconds go**, 15 presets: reading the code 1.9 s, translating it 2.1 s, making it small and writing it out 5.2 s. Joining takes 0.1 s.

**Our own shell** (`shell/wasi.mjs` in the compiler's project) gives the same bytes as theirs and brings Chrome's engine from 1.4 GB down to 1.1 GB. It takes as long.

## Two faults that would have stopped a saber

Found on 2026-12-25 by comparing the browser's software with the normal build, before anything was written to a saber. The size and the speed had looked fine. Both come from the way clang's linker treats sections that GCC's keeps:

1. **The table of interrupt routines was mostly empty** (30 of 79). The board's start-up file never says that the table belongs in the software (`.isr_vector` without the "allocate" flag). Clang's linker then handles it like debug information and throws away what only the table uses. Cure: set the flag when the part is made (`objcopy --set-section-flags .isr_vector=alloc,load,readonly,data`).
2. **Memory for things made while running began at address 0.** The memory map marks `.heap` as `COPY`, which clang's linker puts at address 0. Cure: work out `__HeapBase` and the others in the memory map, and leave those sections out.

Smaller: `crtfastmath.o` was missing, and data in `.iap_info` and `.iap_prefix` that the normal build drops. Since then the start-up block is the proven one byte for byte without copying it over, the table has the same 79 entries in the same places, and all 215 types that can be compared have the same size.

**So a new board pack is only good after this comparison**, not because it links. The scripts are in `backups/browser-builder-2026-12-25/checks` of the main checkout and belong in the project's tests.

## How fast it runs on the saber

Read from the gray saber with ProffieOS's `top` on 2026-12-25, the same 15 presets, each measured once for about 0.4 seconds after a tap. The numbers are rounds of the main loop per second; the blade is worked out at most once a round.

| Preset | Usual software | Browser, `-Oz` | Browser, `-O2` |
|---|---|---|---|
| Duality | 966 | 518 | 1433 |
| Hourglass | 2643 | 2034 | 3147 |
| Split Light | 930 | 405 | 1052 |
| Light Painter | 1314 | 499 | 1337 |
| Fireworks | 5811 | 5479 | 7045 |
| Sundial | 556 | 394 | 648 |
| Mended | 859 | 398 | 1007 |
| Hit Points | 1064 | 519 | 1294 |
| Death of a Star | 636 | 336 | 957 |
| Thin Ice | 579 | 367 | 790 |
| Siphon | 693 | 442 | 1181 |
| Pinball | 547 | 430 | 674 |
| Darksaber | 244 | 207 | 330 |
| Forge | 296 | 126 | 293 |
| Arcade | 5284 | 4974 | 6456 |

**Built for speed (`-O2`), the browser's software is faster than the usual one**: 1.2 times in the middle, 1.7 at best (Siphon), the same on Forge. Built as small as possible (`-Oz`) it reaches 63% in the middle and 38% at worst. No new errors with either, and the audio messages are the same as before. One short measurement each, so small differences mean nothing.

Sizes of this deck: `-Oz` 305 KB, `-Os` 344 KB, `-O2` 392 KB, `-O3` 406 KB, usual build 274 KB, limit 508 KB. Building takes as long with each. **So the builder picks the setting by the room there is:** `-O2` for normal decks, a smaller one only when a deck would not fit otherwise.

## How it is made

### 1. The compiler

Clang and lld from LLVM 22.1, for ARM only, made for the web with [YoWASP's changes](https://github.com/YoWASP/clang) as [`clang-arm`](https://github.com/pmnmalo/clang-arm) does. What we do differently:

| Change | Why | How sure |
| --- | --- | --- |
| Built for speed, not for size | Theirs is built to be small. We win the size back with the two parts | Likely the biggest gain in time. Not measured |
| The browser's wide number instructions (SIMD) | LLVM's lookup tables have code for processors that have them | Perhaps a little. Measure, keep only if it helps |
| `wasm-opt` over the finished file | Tightens it once more | Perhaps a little. Can be tried first, on their file |
| Only what we need: clang and lld | No other tools, no code checker, no debug output, no libraries (we bring GCC's) | Certain, smaller |
| Two parts | Less to download and less memory | Measured, above |

**Two parts.** The first has the 23,000 functions that every deck uses. The second has the rest and is only fetched when something from it is needed. Binaryen's [`wasm-split`](https://emscripten.org/docs/optimizing/Module-Splitting.html) does this from a record of what was used; its makers say it is still changing. If it gives trouble, the simple way works too: when the small one stops, the whole one does the build again.

### 2. The shell around it

Theirs is made for any program and any kind of file system. It caused the 78 seconds, and everything passes through it. Ours is small and does this:

- Runs in the background (a worker), so the page never freezes. Can be stopped.
- Keeps files in memory, and hands over whole files.
- Reports how far it is, in words for the button.
- Turns an error into one sentence and the name of the preset, where that can be known.
- Reads the software out of the joined file, refuses it if a safety check fails, and puts the proven start-up block in place.

It may start as soon as the button's window opens. Plugging in the saber takes longer than the build, so most people would not wait for it at all.

### 3. Board packs

One file per board with everything that doesn't change with a design: ProffieOS, the parts GCC made beforehand, the memory map.

| Pack | State |
| --- | --- |
| V3.9, with the card as a drive | made in the test |
| V3.9, without it | to make |
| V2.2 | to make. It has half the room (262 KB), so 11% more matters. To try there: joining everything as one piece (LTO), which the usual build does as well |

### Which edition to use: `small` (2026-12-26)

The public project builds four editions, all done. All make the same bytes, so the smallest download won. Compared with the one the app had until then:

| Edition | Download | 15 showpieces | Software it makes |
|---|---|---|---|
| In the app before (`@silinx/clang-arm`) | 20.3 MB | 10.8 and 11.3 s | |
| `small` | 19.1 MB | 11.0 and 11.8 s | the same bytes |
| `fast-plain` | 25.4 MB | 10.6 and 10.7 s | the same bytes |
| `fast`, `fast-simd` | 28.9 MB | 13 presets: 11.5 and 11.9 s, against 8.9 s for `small` | the same bytes |

`small` and the one before were compared on all 52 compile-check configs with the clock at the same time: 46 came out byte for byte the same, both refused the same 5 as too big, and one is for a V2. So no new test on a saber was needed. The app uses `small` since 2026-12-26, with only the 31 headers ProffieOS asks for (`scripts/browser-builder/headers.mjs`).

## Where it has to run

Built from things that all these browsers have. The oldest that will do: **Chrome, Edge and other Chromium browsers 91, Firefox 114, Safari 16.4**, also on phones.

Left out on purpose, because one of them would be missing or because GitHub's website can't offer it: several threads in one compiler, the newest error handling (Safari has it since 18.4), waiting inside the compiler (JSPI: Firefox since 153, Safari since 27). Their recipe also allows "extended constants" (Safari since 17.4); ours must not, or older iPhones and Macs drop out. Sources: [WebAssembly features](https://webassembly.org/features/), [workers](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker), [unpacking](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream).

| Where | Build | Put it on the saber | What the app does |
| --- | --- | --- | --- |
| Mac, Windows, Linux, Chromebook: Chrome, Edge, Brave, Opera | must work | yes | the one button. Windows and Linux need their one-time setup |
| Android: Chrome, Samsung Internet | should work, if the memory is enough | yes, with a USB cable | the one button. If the memory isn't enough: hand it over |
| Mac: Safari. Any computer: Firefox | should work | not possible | hands it over, or saves the finished file |
| iPhone, iPad: every browser | not needed | not possible | hands it over |
| Browsers inside other apps (Instagram, Facebook) | not needed | not possible | hands it over |

**Handing over** is a link or a code to scan, which opens the same list in Chrome on a computer or an Android phone. No compiler can change the "not possible" rows: those browsers let no website write over USB.

This also says where to put the effort. An iPhone never has to build anything, because it can't reach the saber anyway. The device that needs the low memory is the Android phone.

**Memory on phones** is the biggest unknown. There is no official number for what a page may use. Reports for recent iPhones speak of [about 2 GB for a page](https://github.com/microsoft/onnxruntime/issues/33793). For Android I found none. Only trying it will tell.

## How it reaches people

From the same place as the app, GitHub Pages, for nothing:

- It compresses these files by itself, so a browser can start on them while they arrive, and [Chrome keeps the prepared version](https://v8.dev/blog/wasm-code-caching) for next time.
- 100 GB a month is its [soft limit](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). At 11 MB that is about 9,000 first visits to the button a month, before that 4,300.
- Fetched only when somebody opens the button, never with the app itself. Kept in the browser under its version. [Safari throws it away](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) after seven days of use without a visit; then it is fetched again.

## How we know it is right

A wrong compiler could make software that misbehaves on somebody's saber. So:

1. **Same input, same bytes**: Chrome's, Safari's and Firefox's engine must make identical files. Checked by GitHub at every change of the compiler.
2. **Everything we can generate must compile**: the cases of `scripts/compile-check` and the random mixes, with this compiler too. GCC's check stays, as the reference.
3. **Safety checks at every build**, on the visitor's computer: start-up block exactly 1,024 bytes and the proven one, the table of interrupt routines filled in the same places as in the normal build, the heap after the fixed data, nothing at address 0, the size fits.
4. **On sabers**: one deck per board pack before it is offered. Until then the button says so and does not offer that board.
5. Versions are fixed. A new LLVM or ProffieOS goes through all of this again.

## Steps

Each has a point where we can stop without having lost much.

| | Step | Done when | Needs from Ken |
| --- | --- | --- | --- |
| 0 | **A browser-built deck on the gray saber** | it behaves like the usual one: blades, sounds, taps, no stutter | his saber and a few minutes. The old software goes back with one click or command |
| 1 | Try `wasm-opt` and `wasm-split` on the copy we have | we know what they bring, without building anything | OK to download Binaryen (7 MB) |
| 2 | Build clang ourselves, unchanged | it makes the same bytes as theirs | OK for a public project on GitHub that does the building |
| 3 | Tune: speed, SIMD, leaving out, two parts | the goals above, or we know why not | |
| 4 | Our shell and the V3 packs | works in all three engines | |
| 5 | The one button uses it, still on a branch | a whole install on the gray saber from the page alone | the saber again |
| 6 | Handing over, then Windows, Android, Linux | tried on a real one of each | devices, or testers from the community |
| 7 | V2 pack | tried on a V2 | a V2, or a tester |
| 8 | Live | | his OK |

**Step 0 comes first on purpose.** Nothing made by clang had run on a saber before 2026-12-25. If it stutters or misbehaves there, all tuning would be for nothing.

Steps 4 and 5 don't depend on 2 and 3: the button can work with the copy we have, and get ours when it is ready.

## Where to build it

| | GitHub | Ken's Mac |
| --- | --- | --- |
| First time | [about 2.5 to 3 hours](https://github.com/pmnmalo/clang-arm/actions), going by their builds | not known; 10 cores against GitHub's 4 |
| After small changes | about 25 minutes | |
| Downloads to the Mac | none, only the result | about 380 MB: LLVM's source (167 MB), the web toolkit wasi-sdk 29 (111 MB), CMake (93 MB), Binaryen (7 MB), Ninja |
| Room | not our problem | 14 GB free, which is tight |
| Seen by others | the recipe is public | no |
| Costs | [nothing for public projects](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) | nothing |

**Recommended: GitHub**, in a project of its own, so the app's repository stays as it is. The recipe holds nothing private: no designs, no sound fonts, no keys. Public also means that anybody can check how the compiler was made, which is right for something that writes to other people's sabers.

## If it falls short

- **Slow on weak computers**: share the presets of a big deck among two to four copies at once. Costs memory, so only on computers, and ProffieOS would have to be cut into pieces for it. Reading the unchanging part of the code once and keeping it saves at most part of the 1.9 s.
- **Too much memory on phones**: they hand over to a computer.
- **Software from clang misbehaves on the saber**: back to the online builder, [`BUILDER_ONLINE_PLAN.md`](BUILDER_ONLINE_PLAN.md). Everything around the button is the same for both.

## Licenses

LLVM is under Apache 2.0 with its own exception: we may change it and pass it on, with its license text. The package we start from lists Apache 2.0, ISC and BSD licenses for its parts; each is checked again when we take something over. ProffieOS stays GPL 3, and its source is in the board pack. All of them are on the site's page `/licenses`.
