// Every design at every other degree of a swing, as the saber would light it:
// once before a blast, and twice after it. Prints a line per angle: the
// design, which of the three it is, the angle, then the LEDs as hex.
#include "prelude.h"
#include "air.h"
#include "blast.h"

constexpr int kLeds = 144;

void Play(int id, StyleAllocator allocator) {
  BlastBlade blade;
  blade.colors.resize(kLeds);
  on_ = true;
  BladeStyle* style = allocator->make();
  blade.SetStyle(style);
  // Time stands still, so the angle set here stays: the tracker answers only once a moment.
  micros_ = 5000000;
  kyber_air = KyberAir();
  kyber_air.run(true);
  // Off the whole degrees: on the line between two columns either one is right.
  for (int time = 0; time < 3; time++) {
   if (time == 1) blade.blast();
   for (float angle = -177.63; angle < 180; angle += 2) {
    float a = angle * M_PI / 180;
    kyber_air.lit = true;
    kyber_air.down = cosf(a) < 0;
    kyber_air.angle = atan2f(sinf(a), fabsf(cosf(a))) * 180 / M_PI;
    kyber_air.turning = 0;
    for (auto& c : blade.colors) c = Color16();
    style->run(&blade);
    printf("%d %d %.2f ", id, time, angle);
    for (auto& c : blade.colors) printf("%02x%02x%02x", c.r >> 8, c.g >> 8, c.b >> 8);
    printf("\n");
   }
  }
}

int main() {
#include "cases.inc"
}
