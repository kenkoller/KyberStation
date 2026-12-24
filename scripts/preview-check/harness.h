// The part of the native harness that isn't ProffieOS. run.sh puts the mocks
// from ProffieOS's own styles/tests.cpp in front of this, and a table of
// styles plus the timeline (events, windows) after it.
//
// Prints, per style and window: the mean color of 16 stretches of the blade,
// how much the whole blade flickers over time, and how much neighboring LEDs
// differ.

// Clash strength in g. The preview has no strength of its own; it uses the middle.
float SaberBase::clash_strength_ = 8.0;

struct Event {
  uint32_t at_ms;
  enum Kind { ON, SOUND, EFFECT, LOCKUP, SWING, ANGLE, TWIST, BATTERY, VARIATION } kind;
  float value;
};
struct Window { const char* name; uint32_t from_ms, to_ms; };

class TimelineBlade : public MockBlade {
public:
  size_t GetEffects(BladeEffect** effects) override {
    *effects = effects_;
    return num_effects_;
  }
  void set_overdrive(int led, Color16 c) override { colors[led] = c; }
  // Newest first, like Blade_Base in blades/abstract_blade.h.
  void Trigger(BladeEffectType type, float location) {
    for (int i = 4; i > 0; i--) effects_[i] = effects_[i - 1];
    effects_[0].type = type;
    effects_[0].start_micros = micros_;
    effects_[0].location = location;
    effects_[0].sound_length = sound_length_;
    effects_[0].wavnum = 0;
    if (num_effects_ < 5) num_effects_++;
  }
private:
  BladeEffect effects_[5] = {};
  size_t num_effects_ = 0;
public:
  float sound_length_ = 0.5;  // seconds, for the next effect
};

constexpr int kSegments = 16;

struct Stats {
  double sum[kSegments][3] = {};
  double total = 0, total_sq = 0, rough = 0;
  int frames = 0;
  void Add(const std::vector<Color16>& c) {
    int n = c.size(), per = n / kSegments;
    double whole = 0, step = 0;
    for (int i = 0; i < n; i++) {
      double rgb[3] = { c[i].r / 257.0, c[i].g / 257.0, c[i].b / 257.0 };
      for (int k = 0; k < 3; k++) sum[i / per][k] += rgb[k] / per;
      whole += (rgb[0] + rgb[1] + rgb[2]) / 3 / n;
      if (i) step += (fabs(c[i].r - c[i-1].r) + fabs(c[i].g - c[i-1].g) + fabs(c[i].b - c[i-1].b)) / 257.0 / 3 / (n - 1);
    }
    total += whole; total_sq += whole * whole; rough += step;
    frames++;
  }
  void Print() const {
    printf("{\"mean\":[");
    for (int s = 0; s < kSegments; s++)
      printf("%s[%.1f,%.1f,%.1f]", s ? "," : "", sum[s][0]/frames, sum[s][1]/frames, sum[s][2]/frames);
    double m = total / frames;
    printf("],\"flicker\":%.2f,\"rough\":%.2f}", sqrt(std::max(0.0, total_sq / frames - m * m)), rough / frames);
  }
};

void RunTimeline(int id, StyleAllocator allocator, const Event* events, int num_events,
                 const Window* windows, int num_windows, int leds, int step_ms, uint32_t end_ms, int runs) {
  std::vector<Stats> stats(num_windows);
  for (int run = 1; run <= runs; run++) {
    srand(run);
    on_ = false;
    SaberBase::SetLockup(SaberBase::LOCKUP_NONE);
    fusor = MockFuse();
    battery_monitor.percent_ = 100;
    micros_ = step_ms * 1000;  // the preview's clock after its first frame
    TimelineBlade blade;
    blade.colors.resize(leds);
    BladeStyle* style = allocator->make();
    blade.SetStyle(style);
    int next = 0;
    // One frame while off, so ignition is seen as a change.
    style->run(&blade);
    for (uint32_t t = 0; t < end_ms; t += step_ms) {
      micros_ = (2 * step_ms + t) * 1000;
      for (; next < num_events && events[next].at_ms <= t; next++) {
        const Event& e = events[next];
        switch (e.kind) {
          case Event::ON:
            on_ = e.value > 0;
            blade.Trigger(on_ ? EFFECT_IGNITION : EFFECT_RETRACTION, 0);
            blade.sound_length_ = 0.5;
            break;
          case Event::SOUND: blade.sound_length_ = e.value; break;
          case Event::EFFECT:
            blade.Trigger((BladeEffectType)(int)e.value, 0.6);
            blade.sound_length_ = 0.5;
            break;
          case Event::LOCKUP: {
            auto was = SaberBase::Lockup();
            auto now = (SaberBase::LockupType)(int)e.value;
            SaberBase::SetLockup(now);
            bool drag = (now == SaberBase::LOCKUP_NONE ? was : now) == SaberBase::LOCKUP_DRAG;
            if (now == SaberBase::LOCKUP_NONE) blade.Trigger(drag ? EFFECT_DRAG_END : EFFECT_LOCKUP_END, 0.6);
            else blade.Trigger(drag ? EFFECT_DRAG_BEGIN : EFFECT_LOCKUP_BEGIN, 0.6);
            break;
          }
          case Event::SWING: fusor.swing_speed_ = e.value; break;
          case Event::ANGLE: fusor.angle1_ = e.value * M_PI / 2; break;
          case Event::TWIST: fusor.angle2_ = e.value * M_PI; break;
          case Event::BATTERY: battery_monitor.percent_ = e.value * 100; break;
          case Event::VARIATION: SaberBase::SetVariation((int)e.value); break;
        }
      }
      dynamic_mixer.Hum(SaberBase::Lockup() ? 6000 : 4000);  // a lockup sound is louder
      style->run(&blade);
      for (int w = 0; w < num_windows; w++)
        if (t >= windows[w].from_ms && t < windows[w].to_ms) stats[w].Add(blade.colors);
    }
    blade.UnSetStyle();
    delete style;
  }
  printf("{\"id\":%d,\"windows\":{", id);
  for (int w = 0; w < num_windows; w++) {
    printf("%s\"%s\":", w ? "," : "", windows[w].name);
    stats[w].Print();
  }
  printf("}}\n");
}
