# ProffieOS firmware binaries

Nothing is bundled here, and the app doesn't offer any prebuilt firmware. The
Install from the browser page only takes a file you built yourself: choose
`ProffieOS.ino.dfu` from the build folder, not the `.iap`, which has no boot
block and won't start the saber.

The `firmware-build` GitHub Actions workflow can still compile test images. To
offer one in the app, first confirm it on a real board, then add it here and to
`components/editor/FlashPanel.tsx`.

ProffieOS is licensed under GPL-3.0 (see `LICENSES/ProffieOS-GPL-3.0.txt`).
Its source is not part of this repository. KyberStation's own source is MIT.
