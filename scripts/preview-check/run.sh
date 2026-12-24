#!/usr/bin/env bash
#
# run.sh [filter] — compare Hardware Preview with ProffieOS itself.
#
# Builds every gallery style against ProffieOS's own style classes, natively,
# plays the same timeline (clash, lockup, swing, …) through both, and lists
# where the colors differ. Needs built packages (pnpm build) and clang++.
#
# run.sh verb [name]   compares something else: what the saber draws from a
# runtime preset (each verb's own template in styles/style_parser.h, filled
# with the design's arguments) with what the editor shows for that design.
# The two are different styles on purpose, so every window is listed.
#
#   PROFFIEOS_REF / PROFFIEOS_SRC / WORK_DIR   as in ../compile-check/run.sh
#   JOBS     compilers to run at once   (default 4)
#   SHARDS   parts to split styles into (default 8)
#   RUNS     times to play each timeline; more tells chance from a real difference
#   MIXED    how many random mixtures of everything to include (default 24)
#   CASES    a JSON file with your own designs, `{ "name": { …design… } }`, shown as `case name`
#
# filter: part of a name, `=name` for exactly one, `a|b` for either.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REF="${PROFFIEOS_REF:-v7.12}"
SRC="${PROFFIEOS_SRC:-https://github.com/profezzorn/ProffieOS.git}"
WORK="${WORK_DIR:-$(mktemp -d)}"
JOBS="${JOBS:-4}"
SHARDS="${SHARDS:-8}"
OUT="$WORK/preview"
mkdir -p "$OUT"
if [ ! -d "$WORK/ProffieOS" ]; then
    git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$REF" "$SRC" "$WORK/ProffieOS"
fi

rm -f "$OUT"/shard-* "$OUT"/native-*
PROFFIEOS_DIR="$WORK/ProffieOS" node "$HERE/generate.mjs" "$OUT" "$SHARDS" "${1:-}"

# ProffieOS's test file starts with stand-ins for the hardware. Use that part,
# with audio that varies like a hum instead of a constant.
python3 - "$WORK/ProffieOS" "$HERE" "$OUT/prelude.h" <<'PY'
import re, sys
os_dir, here, out = sys.argv[1:]
s = open(f'{os_dir}/styles/tests.cpp').read()
s = s[:s.index('struct TestResult')]
s = s.replace('struct MockDynamicMixer {', '''struct MockBattery { float percent_ = 100; float battery_percent() { return percent_; } float battery() { return 4.2; } };
static MockBattery battery_monitor;
#define VOLUME 1000
const int maxLedsPerStrip = 144;
struct MockDynamicMixer {
  int32_t sum_ = 0;
  // Its own generator: styles use rand() a fixed number of times per frame.
  std::mt19937 noise_;
  void Hum(int loudest) { sum_ = (int)(noise_() % (2 * loudest + 1)) - loudest; }
  int32_t get_volume() const { return 1000; }''', 1)
# The board's random(0) is 0. On a Mac, x % 0 is x.
s = s.replace('return (rand() & 0x7fffff) % x;', 'return x ? (rand() & 0x7fffff) % x : 0;')
s = s.replace('return 4093;', 'return sum_;').replace('return 16384;', 'return sum_;').replace('return 100000;', 'return 100000;')
ino = open(f'{os_dir}/ProffieOS.ino').read()
skip = {'styles/file.h', 'styles/pov.h', 'styles/charging.h', 'styles/style_parser.h', 'styles/length_finder.h',
        'styles/show_color.h', 'styles/blade_shortener.h', 'functions/marble.h', 'functions/slice.h', 'functions/alt.h', 'transitions/doeffect.h'}
extra = ['blades/blade_wrapper.h'] + [i for i in re.findall(r'#include "((?:styles|functions|transitions)/[^"]+)"', ino) if i not in skip]
mark = 'Color16 TestRgbArgColors'
s = s.replace(mark, ''.join(f'#include "../{i}"\n' for i in extra) + mark, 1)
open(out, 'w').write('#include <algorithm>\n#include <random>\n' + s + open(f'{here}/harness.h').read())
PY

build() {
    local i="$1"
    cat "$OUT/prelude.h" "$OUT/shard-$i.inc" > "$OUT/shard-$i.cpp"
    # Delayed parsing: ProffieOS 7.12 has one unused template (Rgba16) that never compiles.
    # Zeroed variables: WavLen<EFFECT_X> compares an effect's time with memory it never set. On
    # the board that holds an address, so it always sees the effect; here it held the last answer.
    "${CXX:-clang++}" -O1 -std=c++17 -w -fdelayed-template-parsing -ftrivial-auto-var-init=zero -ftemplate-depth=2000 -fbracket-depth=2000 -I "$WORK/ProffieOS/styles" \
        -o "$OUT/shard-$i" "$OUT/shard-$i.cpp" 2> "$OUT/shard-$i.log" || { echo "part $i did not compile:"; grep -m8 'error' "$OUT/shard-$i.log" | cut -c1-400; return 1; }
    "$OUT/shard-$i" > "$OUT/native-$i.jsonl" 2> "$OUT/shard-$i.err" || { echo "part $i stopped early:"; tail -n 2 "$OUT/shard-$i.err"; return 1; }
}
export -f build; export OUT WORK
seq 0 $((SHARDS - 1)) | xargs -P "$JOBS" -I{} bash -c 'build {}'

node "$HERE/compare.mjs" "$OUT"
