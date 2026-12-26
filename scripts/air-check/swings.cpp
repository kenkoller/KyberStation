// Made-up swings, measured by a made-up sensor, through ProffieOS's own Fusor
// and the code that finds the place in the swing. For each pass it prints how
// many degrees the letters are off on average, and the furthest either way. A
// star is on the pass that paints a word of 100 degrees after a blast at the start.
#include "prelude.h"
#include "air.h"
#include "blast.h"

typedef double D;
struct W { D x, y, z; };
W operator+(W a, W b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
W operator-(W a, W b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
W operator*(W a, D f) { return {a.x * f, a.y * f, a.z * f}; }
D dot(W a, W b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
W cross(W a, W b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
D rad(D a) { return a * M_PI / 180; }
D sine(D a) { return sin(rad(a)); }
D cosine(D a) { return cos(rad(a)); }

// Where the blade points and where the board's second axis does. x is to the
// camera's right, y away from it, z up.
struct Pose { W blade, board; };

// phi: from upright toward the right. tilt: the plane of the swing leans.
// roll: how the board lies in the hilt. heading: which way the person faces.
Pose pose(D phi, D tilt, D roll, D heading) {
  auto turn = [&](W v) {
    v = W{v.x, v.y * cosine(tilt) - v.z * sine(tilt), v.y * sine(tilt) + v.z * cosine(tilt)};
    return W{v.x * cosine(heading) - v.y * sine(heading), v.x * sine(heading) + v.y * cosine(heading), v.z};
  };
  W blade = turn({sine(phi), 0, cosine(phi)}), side = turn({0, 1, 0});
  return {blade, side * cosine(roll) + cross(blade, side) * sine(roll)};
}
D ease(D x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * x * (10 - 15 * x + 6 * x * x); }

typedef std::function<D(D)> Path;
struct Case { std::string name; std::function<Pose(D)> at; Path phi; D end; };

// Held for a second, then back and forth twice.
Path back_and_forth(D from, D to, D seconds, D rest) {
  return [=](D t) {
    D p = from, start = 1;
    for (int i = 0; i < 4; i++, start += seconds + rest) {
      D a = i % 2 ? to : from, b = i % 2 ? from : to;
      if (t >= start) p = a + (b - a) * ease((t - start) / seconds);
    }
    return p;
  };
}
// Upright, out to the side where the word begins, then across.
Path from_upright(D out, D rest) {
  return [=](D t) { return t < 1 + out ? -80 * ease((t - 1) / out) : -80 + 160 * ease((t - 1 - out - rest) / .45); };
}

int main() {
  const D drift = getenv("BIAS") ? atof(getenv("BIAS")) : 3;  // degrees a second, on each axis
  const D arm = 0.35;       // meters from the middle of the swing to the board
  const D frame = 4.6e-3;   // 144 LEDs on each of two blades
  auto same = [](D v) { return [=](D) { return v; }; };
  std::vector<Case> cases;
  auto add = [&](std::string name, Path phi, D end, D tilt = 0, Path roll = nullptr, D heading = 0) {
    if (!roll) roll = same(40);
    cases.push_back({name, [=](D t) { return pose(phi(t), tilt, roll(t), heading); }, phi, end});
  };
  add("slow, 0.7 s", back_and_forth(-75, 75, .7, .05), 4.2, 0, same(0));
  add("medium, 0.45 s", back_and_forth(-75, 75, .45, .05), 3.2, 0, same(0));
  add("fast, 0.3 s", back_and_forth(-75, 75, .3, .05), 2.6, 0, same(0));
  add("board turned 90", back_and_forth(-75, 75, .45, .05), 3.2, 0, same(90));
  add("board turned 200", back_and_forth(-75, 75, .45, .05), 3.2, 0, same(200));
  add("facing another way", back_and_forth(-75, 75, .45, .05), 3.2, 0, same(40), 130);
  add("leaning back 20", back_and_forth(-75, 75, .45, .05), 3.2, 20);
  add("wrist turns by 80", back_and_forth(-75, 75, .45, .05), 3.2, 0, [](D t) { return 20 + 80 * ease((t - 1) / .45); });
  add("a second's rest at each end", back_and_forth(-75, 75, .45, 1), 7);
  add("past level, 100", back_and_forth(-100, 100, .5, .05), 3.4);
  add("upright, out, across", from_upright(.4, .05), 2.4);
  add("upright, out, rest, across", from_upright(.4, .6), 2.6);
  add("upright, slowly out, across", from_upright(.8, .05), 2.6);
  add("forward, then out, then across", [](D t) { return -75 + 150 * ease((t - 3.2) / .45); }, 4);
  cases.back().at = [](D t) {
    D out = ease((t - 1) / .8);
    return pose(-60 - 15 * out + 150 * ease((t - 3.2) / .45), 0, 30, 90 * (1 - out));
  };
  add("tip down", [](D t) { return 255 - 150 * ease((t - 1) / .45); }, 1.6);

  std::mt19937 rng(1);
  std::normal_distribution<D> noise;
  int wrong = 0;
  for (auto& c : cases) {
    fusor = Fusor();
    kyber_air = KyberAir();
    // Cleared first: the detector in it compares with whatever was there, here the blast of the case before.
    alignas(KyberAirOnce) char room[sizeof(KyberAirOnce)] = {};
    KyberAirOnce& once = *new (room) KyberAirOnce;
    BlastBlade blade;
    on_ = true;
    struct Shown { D t; float angle; bool painted; };
    std::vector<Shown> shown;
    const D step = 1.0 / 1660;
    D next_frame = 0, last_frame = 0;
    for (int i = 0; i * step / 2 < c.end; i++) {
      D t = i * step / 2;
      micros_ = 1000000 + (uint32_t)(t * 1e6);
      if (i % 2 == 0) {  // the sensor
        auto axes = [&](D t) { Pose p = c.at(t); return std::array<W, 3>{p.blade, p.board, cross(p.blade, p.board)}; };
        auto place = [&](D t) { return c.at(t).blade * arm; };
        auto now = axes(t), before = axes(t - 1e-4), after = axes(t + 1e-4);
        W spin{0, 0, 0};
        for (int k = 0; k < 3; k++) spin = spin + cross(now[k], (after[k] - before[k]) * (1 / 2e-4)) * .5;
        W force = (place(t + 1e-3) + place(t - 1e-3) - place(t) * 2) * (1 / 1e-6 / 9.80665) + W{0, 0, 1};
        auto measured = [&](W v, D scale, D blur) {
          return Vec3(dot(v, now[0]) * scale + noise(rng) * blur, dot(v, now[1]) * scale + noise(rng) * blur, dot(v, now[2]) * scale + noise(rng) * blur);
        };
        fusor.DoAccel(measured(force, 1, .01), i == 0);
        fusor.DoMotion(measured(spin, 180 / M_PI, .3) + Vec3(drift, -drift, drift), i == 0);
      }
      fusor.Loop();
      if (t < next_frame) continue;
      next_frame = t + frame;
      kyber_air.run(true);
      if (!blade.hit && t > .8) blade.blast();
      float ahead = kyber_air.angle + kyber_air.turning * 1.5 * (t - last_frame), place = .5f + ahead / 100;
      bool open = once.open(&blade, place);
      // Seen from one frame later until the one after that.
      if (kyber_air.lit) shown.push_back({t + 1.5 * frame, ahead, open && place >= 0 && place < 1});
      last_frame = t;
    }

    struct Pass { D sum = 0, least = 1e9, most = -1e9, from = 1e9, to = -1e9; int n = 0, way = 0; };
    std::vector<Pass> passes;
    for (auto& s : shown) {
      D phi = c.phi(s.t), speed = (c.phi(s.t + 1e-3) - c.phi(s.t - 1e-3)) / 2e-3;
      int way = speed > 5 ? 1 : speed < -5 ? -1 : 0;
      // Close to level the letters are out of the picture anyway.
      if (!way || (fabs(phi) > 70 && fabs(phi) < 110)) continue;
      if (passes.empty() || passes.back().way != way) { passes.push_back(Pass()); passes.back().way = way; }
      Pass& p = passes.back();
      D off = s.angle - (phi > 90 ? 180 - phi : phi);
      if (s.painted) { p.from = std::min(p.from, D(s.angle)); p.to = std::max(p.to, D(s.angle)); }
      p.sum += off; p.n++;
      p.least = std::min(p.least, off); p.most = std::max(p.most, off);
    }
    bool ok = !passes.empty();
    // One whole swing, and nothing after it. Part of one may come before, on the way to where it begins.
    int whole = 0;
    for (auto& p : passes) {
      bool all = p.to - p.from > 90;
      if (whole && p.to > p.from) ok = false;
      whole += all;
    }
    ok = ok && whole == 1;
    for (auto& p : passes) ok = ok && p.n > 10 && fabs(p.sum / p.n) < 10;
    if (!ok) wrong++;
    printf("%s %-31s", ok ? "right" : "WRONG", c.name.c_str());
    for (auto& p : passes) printf(" | %s%s %+5.1f (%+.1f to %+.1f)", p.to - p.from > 90 ? "*" : p.to > p.from ? "." : " ", p.way > 0 ? ">" : "<", p.sum / p.n, p.least, p.most);
    printf("\n");
  }
  return wrong ? 1 : 0;
}
