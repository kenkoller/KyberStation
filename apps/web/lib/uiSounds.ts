// KyberStation makes no sounds of its own: all it plays is the user's sound font
// (`audioEngineSingleton`). The calls to this are left from when buttons beeped.

type UISoundId =
  | 'tab-switch'
  | 'panel-open'
  | 'panel-close'
  | 'modal-open'
  | 'modal-close'
  | 'button-click'
  | 'toggle-on'
  | 'toggle-off'
  | 'hover'
  | 'success'
  | 'error'
  | 'copy'
  | 'preset-loaded'
  | 'theme-switch';

export function playUISound(_id: UISoundId): void {}
