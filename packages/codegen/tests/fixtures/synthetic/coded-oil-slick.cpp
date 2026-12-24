// Oil Slick, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    RotateColorsX<
      Sum<
        Saw<Int<3>>,
        Scale<
          ChangeSlowly<
            SwingSpeed<400>,
            Sum<
              Int<50000>,
              IntSelect<
                Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                0,
                0,
                2000000000
              >
            >
          >,
          Int<0>,
          Int<16000>
        >
      >,
      Gradient<
        Rgb<255, 0, 120>,
        Rgb<0, 255, 200>,
        Rgb<120, 0, 255>,
        Rgb<255, 160, 0>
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
    InOutTrL<TrWipe<700>, TrFade<900>>
  >
>()
