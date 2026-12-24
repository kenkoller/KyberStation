// Frostbite, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      AudioFlicker<Rgb<0, 90, 255>, Rgb<0, 50, 170>>,
      AlphaL<
        BrownNoiseFlicker<Rgb<190, 235, 255>, White, 40>,
        SmoothStep<
          Scale<
            ChangeSlowly<
              IsLessThan<SwingSpeed<250>, Int<6000>>,
              Sum<
                Sum<Int<4000>, Scale<SwingSpeed<250>, Int<0>, Int<120000>>>,
                IntSelect<
                  Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                  0,
                  0,
                  2000000000
                >
              >
            >,
            Int<34000>,
            Int<-2000>
          >,
          Int<2500>
        >
      >,
      AlphaL<
        White,
        Mult<
          SparkleF<60, 1500>,
          ChangeSlowly<
            IsLessThan<SwingSpeed<250>, Int<6000>>,
            Sum<
              Sum<Int<4000>, Scale<SwingSpeed<250>, Int<0>, Int<120000>>>,
              IntSelect<
                Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                0,
                0,
                2000000000
              >
            >
          >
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
    InOutTrL<TrWipe<800>, TrFade<900>>
  >
>()
