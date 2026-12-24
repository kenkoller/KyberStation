// Lightning Rod, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      BrownNoiseFlicker<Rgb<10, 10, 40>, Rgb<30, 30, 90>, 60>,
      AlphaL<
        Stripes<
          2500,
          -4000,
          White,
          Rgb<60, 60, 255>,
          Black,
          Rgb<160, 180, 255>,
          Black
        >,
        Mult<
          IsGreaterThan<BladeAngle<>, Int<27000>>,
          Scale<BrownNoiseF<Int<4000>>, Int<9000>, Int<32768>>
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
        TrFade<90>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<510>
      >
    >
  >
>()
