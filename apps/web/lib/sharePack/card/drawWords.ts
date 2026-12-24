import { ignitionName, retractionName, styleOf } from '@/lib/designNames';
import { siteConfig } from '@/lib/siteConfig';
import { fitText } from './canvasUtils';
import type { CardContext } from './cardTypes';

/** The app's own font, whatever name the page gave it. */
function words(weight: number, size: number): string {
  const family = typeof document === 'undefined' ? '' : getComputedStyle(document.body).fontFamily;
  return `${weight} ${size}px ${family || 'system-ui, sans-serif'}`;
}

const seconds = (ms: number) => `${Number((ms / 1000).toFixed(1))} s`;

/** What stands under the name. */
export function cardLines({ config }: CardContext['options']): string[] {
  return [
    `${styleOf(config)}, ${config.ledCount} LEDs`,
    `On: ${ignitionName(config.ignition)}, ${seconds(config.ignitionMs)}`,
    `Off: ${retractionName(config.retraction)}, ${seconds(config.retractionMs)}`,
  ];
}

/** Everything on the card that is read or scanned: whose card it is, the blade's name and settings, and the code that opens it. */
export function drawWords({ ctx, options, layout, theme }: CardContext): void {
  const { left, top, nameY, nameSize, width, height } = layout;
  const { code } = options;
  const bottom = height - 36;
  const room = width - left * 2 - (code ? code.width + 32 : 0);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = theme.quiet;
  ctx.font = "600 20px 'Orbitron', system-ui, sans-serif";
  ctx.fillText('KYBERSTATION', left, top);

  ctx.fillStyle = theme.name;
  ctx.font = words(700, nameSize);
  ctx.fillText(fitText(ctx, options.presetName || options.config.name || 'My blade', room), left, nameY);
  ctx.fillStyle = theme.text;
  const lineSize = Math.round(nameSize * 0.46);
  ctx.font = words(400, lineSize);
  cardLines(options).forEach((line, i) => {
    ctx.fillText(fitText(ctx, line, room), left, nameY + nameSize * 0.9 + i * lineSize * 1.45);
  });

  ctx.fillStyle = theme.quiet;
  ctx.font = words(400, Math.round(lineSize * 0.85));
  ctx.fillText(siteConfig.url.replace(/^https?:\/\//, ''), left, bottom);

  if (code) {
    const [x, y] = [width - left - code.width, bottom - code.height];
    ctx.drawImage(code, x, y);
    ctx.fillStyle = theme.text;
    ctx.font = words(500, 17);
    ctx.textAlign = 'center';
    ctx.fillText('Scan to open', x + code.width / 2, y - 12);
  }
  ctx.restore();
}
