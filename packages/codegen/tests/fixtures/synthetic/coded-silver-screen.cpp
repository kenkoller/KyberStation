// Silver Screen, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      BrownNoiseFlicker<Rgb<150, 150, 150>, Rgb<235, 235, 235>, 150>,
      AlphaL<Black, SparkleF<80, 2000>>,
      AlphaL<Black, Bump<Sin<Int<9>, Int<2000>, Int<30000>>, Int<700>>>,
      AlphaL<
        Black,
        Scale<
          IsLessThan<SlowNoise<Int<8000>>, Int<2500>>,
          Int<0>,
          Int<20000>
        >
      >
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
      TrWipe<500>,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
