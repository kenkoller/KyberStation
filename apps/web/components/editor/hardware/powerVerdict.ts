import { BATTERY_WARNING_THRESHOLD, exceedsBatteryMargin, type Battery } from '@/lib/batteryTypes';
import { BOARD_MAX_MA, type PowerDrawStats } from '@/lib/powerDraw';

export interface PowerVerdict {
  /** `over`: the battery can't give what the blade asks for all the time. */
  level: 'fine' | 'close' | 'over';
  /** What sets the limit. */
  about: 'battery' | 'board';
  headline: string;
  /** What it means and what to do about it. */
  says: string;
}

const amps = (a: number) => `${a.toFixed(1)} A`;

/**
 * Whether the saber gets the power it asks for. Red is only for the one limit a
 * maker gives, what the battery can deliver without a break. The board has no
 * such number: ours is a careful guess, so passing it is a reason to look, not
 * an alarm.
 */
export function powerVerdict({ colorMA, peakMA }: Pick<PowerDrawStats, 'colorMA' | 'peakMA'>, { maxDischargeA }: Pick<Battery, 'maxDischargeA'>): PowerVerdict {
  const steady = colorMA / 1000;
  const peak = peakMA / 1000;
  const enough = `${Math.ceil(peak / BATTERY_WARNING_THRESHOLD)} A or more`;
  if (steady > maxDischargeA) {
    return {
      level: 'over',
      about: 'battery',
      headline: 'Too much for the battery',
      says: `This color asks for ${amps(steady)} all the time, and the battery gives up to ${maxDischargeA} A. Choose a battery for ${enough}, or a darker color.`,
    };
  }
  if (exceedsBatteryMargin(steady, maxDischargeA)) {
    return {
      level: 'close',
      about: 'battery',
      headline: 'Close to what the battery gives',
      says: `This color asks for ${amps(steady)} all the time, and the battery gives up to ${maxDischargeA} A. Choose a battery for ${enough}, or a darker color.`,
    };
  }
  const overBoard = colorMA > BOARD_MAX_MA;
  if (exceedsBatteryMargin(peak, maxDischargeA) && overBoard) {
    return {
      level: 'close',
      about: 'battery',
      headline: 'A lot of power',
      says: `This color asks for more than the ${BOARD_MAX_MA / 1000} A we are careful with, and a flash with every LED white for more than the battery gives. Choose a darker color, or keep white flashes short.`,
    };
  }
  if (exceedsBatteryMargin(peak, maxDischargeA)) {
    return {
      level: 'close',
      about: 'battery',
      headline: 'Keep white flashes short',
      says: `A flash with every LED white asks for ${amps(peak)}, and the battery gives up to ${maxDischargeA} A. For long ones, choose a battery for ${enough}.`,
    };
  }
  if (overBoard) {
    return {
      level: 'close',
      about: 'board',
      headline: 'A lot for the board',
      says: `This color asks for ${amps(steady)} all the time. The maker of the board names no limit, and we are careful above ${BOARD_MAX_MA / 1000} A: choose a darker color, or feel now and then whether the hilt gets hot.`,
    };
  }
  return {
    level: 'fine',
    about: 'battery',
    headline: 'Enough power',
    says: 'The battery gives more than this blade asks for, also in a white flash. Nothing to do.',
  };
}
