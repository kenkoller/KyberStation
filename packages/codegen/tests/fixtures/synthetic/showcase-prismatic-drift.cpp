// ─── Modulation Routing — v1.1 Core ──────────────────────
//
// This blade carries 4 live-modulation bindings in KyberStation's editor.
// Mappable bindings emit as LIVE ProffieOS templates (Scale<...>,
// PulsingF<...>, etc.) so the flashed saber reacts in real time. Bindings
// that don't fit a current template slot snapshot to a static value.
//
// Snapshotted to static values (source -> target * combinator * amount -> snapshot):
//   time -> colorHueShiftSpeed * replace * 50% -> 0
//   angle -> shimmer * add * 40% -> 0.1600  [no AST slot - deferred]
//   (expression) -> shimmer * add * 30% -> 0.1600
//
// Skipped bindings:
//   colorSaturationPulse - target path invalid or non-numeric
//
// See docs/MODULATION_ROUTING_ROADMAP.md for the v1.1+ ladder.
// ───────────────────────────────────────────────────────────

StylePtr<
  Layers<
    Stripes<
      7038,
      58,
      Rgb<244,37,37>,
      Rgb<37,244,37>,
      Rgb<37,37,244>
    >,
    AlphaL<
      Black,
      Scale<
        BrownNoiseF<
          Int<12000>
        >,
        Int<0>,
        Int<5243>
      >
    >,
    BlastL<
      Rgb<240,220,255>
    >,
    SimpleClashL<
      Rgb<255,230,255>,
      40
    >,
    LockupTrL<
      AudioFlickerL<
        Rgb<230,180,255>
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
        TrInstant,
        White,
        TrDelay<34>,
        Black,
        TrWipe<386>
      >,
      TrFade<540>
    >
  >
>()
