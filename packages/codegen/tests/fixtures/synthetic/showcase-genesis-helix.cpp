// ─── Modulation Routing — v1.1 Core ──────────────────────
//
// This blade carries 4 live-modulation bindings in KyberStation's editor.
// Mappable bindings emit as LIVE ProffieOS templates (Scale<...>,
// PulsingF<...>, etc.) so the flashed saber reacts in real time. Bindings
// that don't fit a current template slot snapshot to a static value.
//
// Snapshotted to static values (source -> target * combinator * amount -> snapshot):
//   sound -> shimmer * add * 50% -> 0.2200  [no AST slot - deferred]
//   swing -> shimmer * add * 40% -> 0.2200  [no AST slot - deferred]
//   clash -> shimmer * add * 70% -> 0.2200  [no AST slot - deferred]
//
// Skipped bindings:
//   colorSaturationPulse - target path invalid or non-numeric
//
// See docs/MODULATION_ROUTING_ROADMAP.md for the v1.1+ ladder.
// ───────────────────────────────────────────────────────────

StylePtr<
  Layers<
    Stripes<
      3500,
      1000,
      Rgb<100,220,200>,
      Rgb<178,238,228>
    >,
    BlastL<
      Rgb<240,250,230>
    >,
    SimpleClashL<
      Rgb<255,250,230>,
      40
    >,
    LockupTrL<
      AudioFlickerL<
        Rgb<255,230,160>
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
        TrWipe<130>,
        AlphaL<
          Black,
          SmoothStep<
            Int<8192>,
            Int<0>
          >
        >,
        TrWipe<130>,
        AlphaL<
          Black,
          SmoothStep<
            Int<16384>,
            Int<0>
          >
        >,
        TrWipe<130>,
        AlphaL<
          Black,
          SmoothStep<
            Int<24576>,
            Int<0>
          >
        >,
        TrWipe<130>
      >,
      TrFade<640>
    >
  >
>()
