// Code Rain, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      Rgb<0, 8, 2>,
      SparkleL<Rgb<120, 255, 150>, 30, 400>,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<47>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<47>, Int<36000>, Int<-4000>>, Int<900>>
      >,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<71>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<71>, Int<36000>, Int<-4000>>, Int<900>>
      >,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<113>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<113>, Int<36000>, Int<-4000>>, Int<900>>
      >,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<29>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<29>, Int<36000>, Int<-4000>>, Int<900>>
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
        TrWipe<500>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<983>>>,
        TrInstant
      >,
      TrWipeIn<500>
    >
  >
>()
