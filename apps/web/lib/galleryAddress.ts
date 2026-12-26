/** The part of the gallery page that holds someone's own blades. The site's menu links to it. */
export const MY_BLADES = 'my-blades';

export const asksForMyBlades = (): boolean => window.location.hash === `#${MY_BLADES}`;

/** Takes "My blades" off the address once someone looks at other blades, so that the menu's link works again. */
export function leaveMyBlades(): void {
  if (!asksForMyBlades()) return;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  // The menu marks the place by the address, and replacing it tells nobody.
  window.dispatchEvent(new Event('hashchange'));
}
