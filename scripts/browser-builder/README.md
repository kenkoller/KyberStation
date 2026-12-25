# Building saber software in the browser

The app does this in `apps/web/lib/install/browser/`. Here is what makes the files for it, and what checks them.

**Make the files** (needs arduino-cli with the Proffieboard core 4.6, takes under a minute):

    COMPILER=<folder with llvm.wasm and headers.tar> node scripts/browser-builder/make-pack.mjs

They land in `apps/web/public/compiler`, which is not in git. Without them the app has no button. The compiler comes from [kyberstation-compiler](https://github.com/kenkoller/kyberstation-compiler).

**Build config.h files** with the code the page uses, in Node:

    node scripts/browser-builder/build.mjs --out <folder> my.h another.h

**Check a new pack** before anyone gets it:

1. Every config the app can make: `node scripts/compile-check/generate.mjs <folder>`, then `LOOK=1 node scripts/browser-builder/build.mjs <folder>/*.h`. Split the list and run a few at once.
2. The varied ones completely, without `LOOK`.
3. One deck on a real saber. The first software made this way had a normal size and would not have started.

`patches/` holds what clang needs changed in ProffieOS 7.12 and the Proffieboard core:

- `proffieos.patch`: an argument too many in `styles/rgb.h`, and two wrong `override` in `display/ssd1306.h`. GCC doesn't mind, as long as nobody uses them.
- `core-headers.patch`: the name of the flags register.
- `v3-memory-map.patch`: clang's linker reads `. = 1024` differently, and puts the heap at address 0 if it is marked `COPY`. With checks that stop a build that went wrong.
