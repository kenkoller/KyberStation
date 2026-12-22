// ─── Modulation Routing — v1.1 Core ──────────────────────
//
// This blade carries 5 live-modulation bindings in KyberStation's editor.
// Mappable bindings emit as LIVE ProffieOS templates (Scale<...>,
// PulsingF<...>, etc.) so the flashed saber reacts in real time. Bindings
// that don't fit a current template slot snapshot to a static value.
//
// Mapped to live templates (source -> target * combinator * amount):
//   sound -> shimmer * add * 50%
//
// Snapshotted to static values (source -> target * combinator * amount -> snapshot):
//   (expression) -> shimmer * replace * 100% -> 0
//   sound -> shimmer * add * 50% -> 0
//   clash -> shimmer * add * 80% -> 0  [no AST slot - deferred]
//
// Skipped bindings:
//   colorSaturationPulse - target path invalid or non-numeric
//
// See docs/MODULATION_ROUTING_ROADMAP.md for the v1.1+ ladder.
// ───────────────────────────────────────────────────────────

StylePtr<
  Layers<
    AudioFlicker<
      Rgb<220,60,240>,
      Mix<
        Scale<
          NoisySoundLevel,
          Int<0>,
          Int<16384>
        >,
        Rgb<220,60,240>,
        White
      >
    >,
    BlastL<
      Rgb<240,220,255>
    >,
    SimpleClashL<
      Rgb<255,240,255>,
      40
    >,
    LockupTrL<
      AudioFlickerL<
        Rgb<240,200,255>
      >,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<
        Rgb<255,150,0>
      >,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<
        3000,
        -3500,
        Rgb<100,100,255>,
        White,
        Rgb<50,50,200>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<
          NoisySoundLevel,
          Rgb<255,200,0>,
          White
        >,
        SmoothStep<
          Int<26000>,
          Int<4000>
        >
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrWipe<420>,
        AlphaL<
          Black,
          IsLessThan<
            RandomPerLEDF,
            Int<983>
          >
        >,
        TrInstant
      >,
      TrFade<580>
    >
  >
>()
