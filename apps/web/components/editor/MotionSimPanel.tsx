'use client';
import { useBladeStore } from '@/stores/bladeStore';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { ScrubField } from '@/components/shared/ScrubField';

export function MotionSimPanel() {
  const motionSim = useBladeStore((s) => s.motionSim);
  const setMotionSim = useBladeStore((s) => s.setMotionSim);

  return (
    <div className="space-y-2">
      {/* Motion sliders */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-1.5 flex items-center gap-1">
          Motion Parameters
          <HelpTooltip about="Motion Parameters" text="These sliders stand in for the motion sensor in your saber. Styles, layers, reactions and routes that follow motion answer right away. Nothing here is exported." proffie="SwingSpeed<>, BladeAngle<>, TwistAngle<>" />
        </h3>

        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
          {/* Swing Speed */}
          <div>
            <ScrubField
              id="motion-swing"
              label="Swing Speed"
              help="How fast the saber is being swung. Styles that follow a swing light up here without you moving anything."
              proffie="SwingSpeed<>"
              min={0} max={100}
              value={motionSim.swing}
              onChange={(v) => setMotionSim({ swing: v })}
              unit="%"
              labelClassName="w-28"
              readoutClassName="w-10"
            />
            <div className="flex justify-between text-ui-xs text-text-muted mt-1 ml-[124px]">
              <span>Still</span>
              <span>Full Swing</span>
            </div>
          </div>

          {/* Blade Angle */}
          <div>
            <ScrubField
              id="motion-angle"
              label="Blade Angle"
              help="Where the blade points, from straight down to straight up. Some styles follow it, and so does an ignition that depends on the angle."
              proffie="BladeAngle<>"
              min={0} max={100}
              value={motionSim.angle}
              onChange={(v) => setMotionSim({ angle: v })}
              format={(v) => `${v - 50 > 0 ? '+' : ''}${v - 50}`}
              labelClassName="w-28"
              readoutClassName="w-10"
            />
            <div className="flex justify-between text-ui-xs text-text-muted mt-1 ml-[124px]">
              <span>Down</span>
              <span>Level</span>
              <span>Up</span>
            </div>
          </div>

          {/* Twist */}
          <div>
            <ScrubField
              id="motion-twist"
              label="Twist"
              help="How far the hilt is rolled in your hand, like a screwdriver. Styles that follow a twist answer to it."
              proffie="TwistAngle<>"
              min={0} max={100}
              value={motionSim.twist}
              onChange={(v) => setMotionSim({ twist: v })}
              format={(v) => `${v - 50 > 0 ? '+' : ''}${v - 50}`}
              labelClassName="w-28"
              readoutClassName="w-10"
            />
            <div className="flex justify-between text-ui-xs text-text-muted mt-1 ml-[124px]">
              <span>Turned left</span>
              <span>Middle</span>
              <span>Turned right</span>
            </div>
          </div>
        </div>
      </div>

      {/* Auto modes */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-1.5 flex items-center gap-1">
          Auto Modes
          <HelpTooltip about="Auto Modes" text="The blade moves or fights by itself, so you can watch. Only the preview does this." />
        </h3>

        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <span className="text-ui-xs text-text-secondary">Auto-Swing</span>
              <p className="text-ui-sm text-text-muted">
                Swings the blade again and again
              </p>
            </div>
            <button
              onClick={() => setMotionSim({ autoSwing: !motionSim.autoSwing })}
              role="switch"
              aria-checked={motionSim.autoSwing}
              aria-label="Toggle auto-swing"
              className={`relative after:absolute after:-inset-1 w-10 h-5 rounded-full transition-colors ${
                motionSim.autoSwing ? 'bg-accent' : 'bg-bg-deep border border-border-subtle'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                  motionSim.autoSwing ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <span className="text-ui-xs text-text-secondary">Auto-Duel</span>
              <p className="text-ui-sm text-text-muted">
                Plays clashes, blasts and lockups at random
              </p>
            </div>
            <button
              onClick={() => setMotionSim({ autoDuel: !motionSim.autoDuel })}
              role="switch"
              aria-checked={motionSim.autoDuel}
              aria-label="Toggle auto-duel"
              className={`relative after:absolute after:-inset-1 w-10 h-5 rounded-full transition-colors ${
                motionSim.autoDuel ? 'bg-accent' : 'bg-bg-deep border border-border-subtle'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                  motionSim.autoDuel ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </label>
        </div>
      </div>

      {/* ProffieOS mapping info */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-1.5">
          On the saber
        </h3>
        <div className="bg-bg-surface rounded-panel p-2 border border-border-subtle space-y-2">
          <div className="text-ui-xs text-text-secondary leading-relaxed">
            <p className="mb-2">
              These sliders move the blade on this page only. On the saber, its motion sensor
              takes their place. Nothing here is exported.
            </p>
          </div>

          <div className="space-y-2">
            <div className="border-b border-border-subtle pb-2">
              <div className="text-ui-sm text-accent font-medium">SwingSpeed&lt;&gt;</div>
              <div className="text-ui-sm text-text-muted">
                The swing slider. From 0 (still) to 32768 (full swing).
              </div>
            </div>

            <div className="border-b border-border-subtle pb-2">
              <div className="text-ui-sm text-accent font-medium">BladeAngle&lt;&gt;</div>
              <div className="text-ui-sm text-text-muted">
                The angle slider. From 0 (down) to 32768 (up).
              </div>
            </div>

            <div className="border-b border-border-subtle pb-2">
              <div className="text-ui-sm text-accent font-medium">TwistAngle&lt;&gt;</div>
              <div className="text-ui-sm text-text-muted">
                The twist slider. From 0 to 32768.
              </div>
            </div>

            <div className="pb-2">
              <div className="text-ui-sm text-accent font-medium">SoundLevel&lt;&gt;</div>
              <div className="text-ui-sm text-text-muted">
                Follows the swing slider here, and the real sound on the saber. From 0 to 32768.
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
