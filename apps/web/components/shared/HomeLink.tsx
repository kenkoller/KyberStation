import type { AnchorHTMLAttributes } from 'react';
import { withBasePath } from '@/lib/basePath';

/**
 * A link to the home page. Not `Link`: on GitHub Pages it asks for a file with
 * the home page's data under a name that doesn't exist there.
 */
export function HomeLink(props: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return <a href={withBasePath('/')} {...props} />;
}
