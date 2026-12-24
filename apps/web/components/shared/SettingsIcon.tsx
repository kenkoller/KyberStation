/** A gear, drawn like the other icons in the toolbar. */
export function SettingsIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.53 2.70 L6.80 1.00 L9.20 1.00 L9.47 2.70 L10.71 3.21 L12.10 2.20 L13.80 3.90 L12.79 5.29 L13.30 6.53 L15.00 6.80 L15.00 9.20 L13.30 9.47 L12.79 10.71 L13.80 12.10 L12.10 13.80 L10.71 12.79 L9.47 13.30 L9.20 15.00 L6.80 15.00 L6.53 13.30 L5.29 12.79 L3.90 13.80 L2.20 12.10 L3.21 10.71 L2.70 9.47 L1.00 9.20 L1.00 6.80 L2.70 6.53 L3.21 5.29 L2.20 3.90 L3.90 2.20 L5.29 3.21Z" />
      <circle cx="8" cy="8" r="2.4" />
    </svg>
  );
}
