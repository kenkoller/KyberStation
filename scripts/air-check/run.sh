#!/usr/bin/env bash
#
# run.sh — check words and pictures in the air without a saber.
#
# 1. Swings: a made-up motion sensor in a hilt that swings, through ProffieOS's
#    own motion code (common/fuse.h) and the code we add to config.h. Does the
#    word begin on the right side, however the board lies in the hilt, and how
#    far off are the letters? BIAS=<degrees a second> makes the sensor worse.
#    After a blast it has to paint one whole swing and then stop.
# 2. Dots: the same designs through the templates in C++ and through the ones
#    the app draws with. Every LED at every angle has to be the same, before a
#    blast and after it.
#
# Needs built packages (pnpm build) and clang++. PROFFIEOS_REF, PROFFIEOS_SRC
# and WORK_DIR as in ../compile-check/run.sh.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REF="${PROFFIEOS_REF:-v7.12}"
SRC="${PROFFIEOS_SRC:-https://github.com/profezzorn/ProffieOS.git}"
WORK="${WORK_DIR:-$(mktemp -d)}"
OUT="$WORK/air"
mkdir -p "$OUT"
if [ ! -d "$WORK/ProffieOS" ]; then
    git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$REF" "$SRC" "$WORK/ProffieOS"
fi

node "$HERE/dots.mjs" write "$OUT"

# ProffieOS's test file starts with stand-ins for the hardware. All but the one
# for the motion sensor's numbers: that has to be the real thing here.
python3 - "$WORK/ProffieOS" "$OUT/prelude.h" <<'PY'
import sys
os_dir, out = sys.argv[1:]
s = open(f'{os_dir}/styles/tests.cpp').read()
s = s[:s.index('struct TestResult')]
s = s.replace('#define COMMON_FUSE_H\n', '', 1)
a, end = s.index('struct V3 {'), 'MockFuse fusor;'
s = s[:a] + s[s.index(end) + len(end):]
s = s.replace('  static void DoHFLoop() {}\n', '  static void DoHFLoop() {}\n  virtual const char* name() = 0;\n  virtual void Loop() = 0;\n', 1)
# This header has the declarations fuse.h needs in front of it.
open(out, 'w').write('#include <algorithm>\n#include <array>\n#include <functional>\n#include <random>\n#include <string>\n' + s + f'''
#include "{os_dir}/common/fuse.h"
#include "{os_dir}/styles/rotate_color.h"
''')
PY

FLAGS="-O1 -std=c++17 -w -fdelayed-template-parsing -fbracket-depth=2000 -I $WORK/ProffieOS/styles -I $OUT -I $HERE"
"${CXX:-clang++}" $FLAGS "$HERE/swings.cpp" -o "$OUT/swings" &
"${CXX:-clang++}" $FLAGS "$HERE/dots.cpp" -o "$OUT/dots"
wait $!

failed=0
"$OUT/swings" || failed=1
"$OUT/dots" > "$OUT/dots.txt"
node "$HERE/dots.mjs" compare "$OUT" || failed=1
exit $failed
