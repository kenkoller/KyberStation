// ─── What a thing on the screen is, and what it does ───
//
// Help mode, and the test that finds controls without an explanation, both ask
// here. The words come from the control itself: a topic it names with
// `data-help`, the "?" next to it, its hint, or the topic of the group it is in.

import { about } from '../about';
import { helpTopic, topicByName, type HelpTopic } from './topics';

export interface Explanation {
  /** What the words are about, and where the bubble goes. */
  anchor: Element;
  name: string;
  text: string;
  /** The ProffieOS template behind it, for people who read code. */
  proffie?: string;
}

/** Everything a person can use. */
export const CONTROL =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, ' +
  '[role="button"], [role="slider"], [role="option"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="separator"][tabindex]';

/** Things you set to a value. The others are pressed. */
const SETTING = 'input, select, textarea, [role="slider"], [role="switch"], [role="checkbox"], [role="radiogroup"], [role="listbox"]';

/** `data-title` is where Help mode keeps a hint while it shows the words itself. */
export const TITLED = '[title], [data-title]';

const HELP_BUTTON = 'button[aria-label^="Help: "]';

const squeeze = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const textOfIds = (el: Element, attribute: string) =>
  squeeze((el.getAttribute(attribute) ?? '').split(' ').map((id) => (id && document.getElementById(id)?.textContent) || '').join(' '));

/** The pieces of text in a control, in the order they are read. */
function lines(el: Element): string[] {
  const found: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = squeeze(node.textContent);
      if (/[\p{L}\p{N}]/u.test(text)) found.push(text);
    } else if (node instanceof Element && node.getAttribute('aria-hidden') !== 'true' && node.tagName !== 'svg') {
      node.childNodes.forEach(walk);
    }
  };
  walk(el);
  return found;
}

export function nameOf(el: Element): string {
  const label = squeeze(el.getAttribute('aria-label')) || textOfIds(el, 'aria-labelledby');
  if (label) return label.replace(/^Help: /, '');
  const own = (el as HTMLInputElement).labels?.[0];
  return lines(own ?? el)[0] ?? squeeze(el.getAttribute('title')) ?? '';
}

function topicOf(el: Element | null): HelpTopic | null {
  const id = el?.getAttribute('data-help') ?? (el?.getAttribute('role') === 'separator' ? 'resize' : null);
  return (id && helpTopic(id)) || null;
}

/**
 * The "?" that belongs to a control sits in the same row or the row above. One
 * with the control's own name always does; another only to something you set.
 */
function helpBeside(el: Element, name: string): Element | null {
  const isSetting = el.matches(SETTING);
  for (let near = el.parentElement, steps = 0; near && steps < 3; near = near.parentElement, steps++) {
    const helps = [...near.querySelectorAll(HELP_BUTTON)];
    const named = helps.find((help) => same(nameOf(help), name));
    if (named) return named;
    // A row with more than one "?" is a list of controls, not the row of this one.
    if (helps.length > 0) return isSetting && helps.length === 1 ? helps[0] : null;
  }
  return null;
}

/** Enough words to say what something does, more than its name again. */
const describes = (line: string) => line.split(' ').length >= 4;

/** Explains one control or region. Null when nothing does. */
export function explain(el: Element): Explanation | null {
  const name = nameOf(el);
  const own = topicOf(el);
  if (own) return { anchor: el, name: own.name ?? name, text: own.text };

  const choice = about(el.closest('[data-about]')?.getAttribute('data-about'));
  if (choice) return { anchor: el, name: name || choice.name, text: [choice.text, choice.note].filter(Boolean).join(' ') };

  const described = textOfIds(el, 'aria-describedby');
  if (described) return { anchor: el, name, text: described, proffie: el.getAttribute('data-proffie') ?? undefined };

  const titled = el.closest(TITLED) ?? el.closest('label')?.querySelector(TITLED);
  const title = squeeze(titled?.getAttribute('title') ?? titled?.getAttribute('data-title'));
  if (describes(title)) return { anchor: el, name, text: title };

  const beside = helpBeside(el, name);
  if (beside) return { ...explain(beside)!, anchor: el, name };

  const said = lines(el.closest('label') ?? el).slice(1).filter(describes).join(' ');
  if (said) return { anchor: el, name, text: said };

  // One of several: what the whole list is for.
  const list = el.matches('[role="radio"], [role="option"], input[type="radio"]') ? el.closest('[role="radiogroup"], [role="listbox"], fieldset') : null;
  const aboutList = list && !list.hasAttribute('data-help') ? explain(list) : null;
  if (aboutList) return { ...aboutList, anchor: el, name };

  const known = topicByName(name) ?? (el.matches('a[href*="/docs"]') ? helpTopic('guide') : undefined);
  if (known) return { anchor: el, name, text: known.text };

  const group = topicOf(el.parentElement?.closest('[data-help]') ?? null);
  return group ? { anchor: el, name: name || group.name || '', text: group.text } : null;
}

/** What the pointer is on: the nearest control, or the nearest thing with words of its own. */
export function explainAt(target: Element): Explanation | null {
  const label = target.closest('label');
  const near = target.closest(`${CONTROL}, [data-help], ${TITLED}`);
  const el = near && !(label && near.contains(label)) ? near : label?.control ?? near;
  return el && explain(el);
}
