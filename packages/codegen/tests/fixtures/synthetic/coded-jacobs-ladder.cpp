// Jacob's Ladder, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      Rgb<4, 0, 14>,
      AlphaL<
        BrownNoiseFlicker<White, Rgb<150, 90, 255>, 400>,
        Bump<
          Saw<Int<40>, Int<0>, Int<34000>>,
          Scale<Saw<Int<40>, Int<0>, Int<34000>>, Int<1500>, Int<9000>>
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
      TrConcat<
        TrFade<400>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrFade<100>
      >,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
