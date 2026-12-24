// Hologram, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      Stripes<1500, -700, Rgb<0, 200, 255>, Rgb<0, 90, 160>>,
      AlphaL<Black, SparkleF<200, 2500>>,
      AlphaL<Rgb<255, 0, 90>, IsLessThan<SlowNoise<Int<5000>>, Int<3500>>>
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrWipe<500>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<983>>>,
        TrInstant
      >,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
