// ─── Modulation Routing — v1.1 Core ──────────────────────
//
// This blade carries 4 live-modulation bindings in KyberStation's editor.
// Mappable bindings emit as LIVE ProffieOS templates (Scale<...>,
// PulsingF<...>, etc.) so the flashed saber reacts in real time. Bindings
// that don't fit a current template slot snapshot to a static value.
//
// Snapshotted to static values (source -> target * combinator * amount -> snapshot):
//   (expression) -> shimmer * replace * 100% -> 0
//   sound -> shimmer * add * 40% -> 0  [no AST slot - deferred]
//   clash -> shimmer * add * 90% -> 0  [no AST slot - deferred]
//   (expression) -> shimmer * add * 30% -> 0
//
// See docs/MODULATION_ROUTING_ROADMAP.md for the v1.1+ ladder.
// ───────────────────────────────────────────────────────────

StylePtr<
  Layers<
    Layers<
      Rgb<2,6,10>,
      AlphaL<
        Rgb<60,140,240>,
        Bump<
          Sin<Scale<SwingSpeed<500>,Int<45>,Int<158>>>,
          Int<8192>
        >
      >,
      AlphaL<
        Rgb<255,255,240>,
        Bump<
          Sin<Scale<SwingSpeed<500>,Int<45>,Int<158>>>,
          Int<2294>
        >
      >
    >,
    BlastL<
      Rgb<240,250,255>
    >,
    SimpleClashL<
      Rgb<240,250,255>,
      40
    >,
    LockupTrL<
      AudioFlickerL<
        Rgb<200,220,255>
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
        TrDelay<29>,
        Black,
        TrWipe<331>
      >,
      TrFade<540>
    >
  >
>()
