import { useEffect, useState } from 'react';

/**
 * Which design the screen wears.
 *
 * Apart from light and dark there are now two designs: `classic`, the one the
 * software has always had and every existing user keeps, and `brand`, the
 * mobile app's look (owner, 2026-12-03). The design is an attribute on <html>
 * -- `data-design="brand"` -- and theme/tokens.css restates its variables under
 * that attribute, so no component asks which design is on.
 *
 * The looks are one at a time -- new design, classic light, classic dark -- and
 * theme/look.ts holds the rules; this file stores and paints what it decides.
 *
 * ponytail: the choice is kept in this browser (localStorage), not on the
 * user's account, so it does not follow someone to another computer. That needs
 * one column on `user_theme_settings` in the API; when it exists, read it in
 * `fromStorage`. A browser with nothing stored starts on Modern (the default).
 */
export type { ColorMode, Design, Look, ModeChoice } from './look';
import { settle, withDesign, withMode } from './look';
import type { ColorMode, Design, Look, ModeChoice } from './look';

const STORAGE_KEY = 'ui-design';
/** JSON, `"light"` or `"dark"` -- the format hooks/useLocalStorage has always written. */
const MODE_KEY = 'color-theme';
/** The mode to go back to when the new design is switched off. */
const BEFORE_KEY = 'color-theme-before-design';
const CHANGED = 'ui-design-changed';

const fromStorage = (): Look => {
  try {
    const ls = window.localStorage;
    const dark = (value: string | null): ColorMode =>
      (value || '').replace(/^"|"$/g, '') === 'dark' ? 'dark' : 'light';
    const stored = ls.getItem(STORAGE_KEY);
    const mode = dark(ls.getItem(MODE_KEY));
    // Modern is the default (owner, 2026-12-08). Nothing stored means no choice
    // was ever made -- unless Dark was picked on the old two-way switch, which
    // stays the classic dark it was.
    const design: Design =
      stored === 'brand' || stored === 'classic' ? stored : mode === 'dark' ? 'classic' : 'brand';
    return settle(design, mode, dark(ls.getItem(BEFORE_KEY)));
  } catch {
    return settle('brand', 'light', 'light');
  }
};

/**
 * The look in force. Held here as well as in storage so the switches still
 * work for the length of a visit in a browser with storage disabled.
 */
let current: Look = fromStorage();

const paint = (look: Look): void => {
  const root = document.documentElement;
  root.classList.toggle('dark', look.mode === 'dark');
  if (look.design === 'brand') root.setAttribute('data-design', 'brand');
  else root.removeAttribute('data-design');
};

export const getLook = (): Look => current;

/**
 * Put a look on the page and remember it. The only writer of the `dark` class,
 * `data-design` and the three keys after index.html, which reapplies them
 * before the first paint.
 *
 * `color-theme` is light while the new design is on -- some twenty dropdowns
 * read that key themselves to choose their colours, and they must draw light.
 */
export const applyLook = (look: Look): void => {
  current = look;
  paint(look);
  try {
    window.localStorage.setItem(STORAGE_KEY, look.design);
    window.localStorage.setItem(MODE_KEY, JSON.stringify(look.mode));
    window.localStorage.setItem(BEFORE_KEY, look.before);
  } catch {
    /* Storage disabled: the look still holds until the page is reloaded. */
  }
  window.dispatchEvent(new Event(CHANGED));
};

/** The "New design" switch: on is light; off returns to the mode in use before. */
export const applyDesign = (design: Design): void => applyLook(withDesign(current, design));

/** The Off / Light / Dark control: Off is the new design, the other two leave it. */
export const applyMode = (choice: ModeChoice): void => applyLook(withMode(current, choice));

export const readDesign = (): Design => current.design;

// Changed in another tab of this browser: wear it here too.
window.addEventListener('storage', (event) => {
  if (event.key !== null && ![STORAGE_KEY, MODE_KEY, BEFORE_KEY].includes(event.key)) return;
  current = fromStorage();
  paint(current);
  window.dispatchEvent(new Event(CHANGED));
});

/** The look in force, and again whenever either control changes it. */
export const useLook = (): Look => {
  const [look, setLook] = useState<Look>(current);

  useEffect(() => {
    const sync = () => setLook(current);
    sync();
    window.addEventListener(CHANGED, sync);
    return () => window.removeEventListener(CHANGED, sync);
  }, []);

  return look;
};

/** The design in force, and a way to change it. */
export const useDesign = (): [Design, (design: Design) => void] => [useLook().design, applyDesign];

/**
 * Whether a chrome colour (`--c-header`, `--c-sidebar`) is a dark one right now.
 *
 * The bar and the menu take their colour from a variable -- the design sets it,
 * and a user may repaint it from the theme form -- so what is written on them
 * cannot be decided in the markup. This reads the colour actually in force and
 * says whether it wants light ink; the caller then wears `dark dark-zone`. It
 * looks again whenever <html> changes class (the mode), style (a user theme)
 * or data-design.
 */
export const useVarIsDark = (variable: string): boolean => {
  const read = () => {
    const [r, g, b] = getComputedStyle(document.documentElement)
      .getPropertyValue(variable)
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if ([r, g, b].some((n) => !Number.isFinite(n))) return false;
    // Perceived brightness, 0-255. Under the midpoint, white text reads better.
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  };
  const [dark, setDark] = useState(read);

  useEffect(() => {
    const observer = new MutationObserver(() => setDark(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-design'],
    });
    setDark(read());
    return () => observer.disconnect();
  }, [variable]);

  return dark;
};
