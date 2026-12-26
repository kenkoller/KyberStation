/**
 * The line icons of the public pages. Drawn instead of typed: browsers show
 * some characters (⚡, ⚠) as emoji in colors of their own.
 */
const PATHS = {
  blade: 'M8.7 13.2 18 3.9a1.5 1.5 0 0 1 2.1 2.1l-9.3 9.3M7.6 12.1l4.3 4.3M9.2 14.8 4 20',
  presets: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  effects: 'M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6 9 9M15 15l3.4 3.4M5.6 18.4 9 15M15 9l3.4-3.4',
  ignition: 'M12 3v8.5M7 6.6a7.5 7.5 0 1 0 10 0',
  routing: 'M8 12h2.5c4 0 2.5-6 6.5-6M10.5 12c4 0 2.5 6 6.5 6M4 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  code: 'm7.5 7-5 5 5 5M16.5 7l5 5-5 5M13.8 5l-3.6 14',
  sound: 'M4 10v4M8 6.5v11M12 9v6M16 4v16M20 10v4',
  picture: 'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5zM3.5 17l5-4.5 3.5 3 4-4 5 5M7.5 9h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  private: 'M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11zM8 11V8a4 4 0 0 1 8 0v3',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  untested: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.7h.01',
  note: 'M6 3h8l4 4v14H6zM9 11.5h6M9 15.5h6',
  backup: 'M12 3 5 5.8v5.7c0 4.3 2.9 7.7 7 9.5 4.1-1.8 7-5.2 7-9.5V5.8zM9 12l2.2 2.2L15.2 10',
  install: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14',
  book: 'M12 6.5C10 5 7 4.5 3.5 4.5V18c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5c-3.5 0-6.5.5-8.5 2zM12 6.5V20',
  heart: 'M12 20C6 15.8 3.5 12.5 3.5 9.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.2c0 3.3-2.5 6.6-8.5 10.8z',
  browser: 'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5zM3 9.5h18',
} as const;

export type FeatureIconName = keyof typeof PATHS;

export function FeatureIcon({ name, className = 'h-6 w-6' }: { name: FeatureIconName; className?: string }): JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
