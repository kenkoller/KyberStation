/**
 * True when the address asks for something specific: a shared design
 * (`?s=` or the old `#<base64>`), a preset, or the wizard. Those visitors
 * go straight to it; the intro and first-run setup wait for a plain visit.
 */
export function arrivedWithIntent(location: Pick<Location, 'search' | 'hash'>): boolean {
  const params = new URLSearchParams(location.search);
  return (
    Boolean(params.get('s') || params.get('preset')) ||
    params.get('wizard') === '1' ||
    location.hash.length > 10
  );
}
