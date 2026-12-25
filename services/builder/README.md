# The builder

The app builds software for a saber in the browser
([`scripts/browser-builder`](../../scripts/browser-builder/README.md)). This small
server does the same step with the usual compiler, for a board the browser has
no files for (a V2) and to compare: it takes a `config.h` and answers with
`ProffieOS.ino.dfu`.

```bash
node services/builder/server.mjs
```

It needs Node, git, and `arduino-cli` with the `proffieboard:stm32l4@4.6` core
(the same tools as `scripts/compile-check`). It has no npm packages. The first
start fetches ProffieOS 7.12. A build takes about 20 seconds, and the same
`config.h` again takes none.

The app finds it at `NEXT_PUBLIC_BUILDER_URL`. A development server looks at
`http://127.0.0.1:4410`, the default address.

| File | What it does |
| --- | --- |
| `guard.mjs` | What a `config.h` may contain. C++ can read files while it compiles, so only ProffieOS's own headers may be included. |
| `toolchain.mjs` | Runs the compiler, with a time limit. |
| `server.mjs` | `POST /build`, one build at a time, and the settings it takes. |
| `builder.test.mjs` | `node --test services/builder/*.test.mjs` |

## Before this goes online

It has only run on one computer so far. Where it could run and what that costs:
[`docs/BUILDER_ONLINE_PLAN.md`](../../docs/BUILDER_ONLINE_PLAN.md). A public one also needs:

- its own container without secrets, with a memory limit (the guard is one
  layer, not the only one);
- a limit per visitor, and a ceiling on what it may cost;
- `ALLOW_ORIGINS` set to our site, and our site built with
  `NEXT_PUBLIC_BUILDER_URL`.

ProffieOS is GPL 3. Whoever gets a build has to be able to get its source: the
app offers the `config.h` it was built from and links to that ProffieOS version.
