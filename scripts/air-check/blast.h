// ProffieOS's stand-in for a blade never has any effects. This one can be hit by a blast.
struct BlastBlade : MockBlade {
  BladeEffect effect;
  bool hit = false;
  void blast() {
    effect.type = EFFECT_BLAST;
    effect.start_micros = micros_;
    effect.location = .5;
    effect.sound_length = 0;
    effect.wavnum = 0;
    hit = true;
  }
  size_t GetEffects(BladeEffect** effects) override {
    *effects = &effect;
    return hit;
  }
};
