import { useEffect } from 'react';
import i18n from '../../../i18n';

/**
 * Ctrl+S presses the Save button on screen, Ctrl+U the Update button and
 * Ctrl+P the Print button (owner, 2026-12-07).
 * Never the other way round (owner, 2026-12-07): while an entry is being
 * edited Ctrl+S does nothing, so it can never save a second copy.
 *
 * It clicks the real button rather than calling a handler, so it takes that
 * button's own path: its validation, its disabled state while saving, whatever
 * it does on a refusal.
 *
 * ONE listener for the whole app, on window in the bubble phase, so it runs
 * after a screen's own useCtrlS (document, capture) and stands back when that
 * one has handled the key (defaultPrevented). A new screen gets both shortcuts
 * by labelling its buttons Save / Update -- nothing to wire.
 *
 * ponytail: the button is found by its label in English or in the screen's
 * language (uiLabel.Save / uiLabel.Update), so the label is the contract. A
 * data attribute is the upgrade if a button ever needs another wording.
 */

type Action = 'save' | 'update' | 'print';
const ENGLISH: Record<Action, string> = { save: 'Save', update: 'Update', print: 'Print' };

const labelOf = (button: HTMLButtonElement) =>
  (button.textContent || button.getAttribute('title') || button.getAttribute('aria-label') || '').trim();

/** 0 = exactly "Save", 1 = starts with it ("Save Invoice"), 2 = names it elsewhere ("ইনভয়েস সেভ করুন"), -1 = no. */
const rankOf = (label: string, action: Action): number => {
  const english = ENGLISH[action];
  const local = i18n.t(`uiLabel.${english}`);
  const lower = label.toLowerCase();
  if (lower === english.toLowerCase() || label === local) return 0;
  if (new RegExp(`^${english}\\b`, 'i').test(label) || label.startsWith(`${local} `)) return 1;
  if (local !== english && label.split(/\s+/).includes(local)) return 2;
  return -1;
};

const isUsable = (button: HTMLButtonElement) => {
  if (button.disabled) return false;
  // print copies and closed dropdowns are in the DOM but not on screen
  const rect = button.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const findButton = (action: Action): HTMLButtonElement | undefined => {
  let best: HTMLButtonElement | undefined;
  let bestRank = 3;
  // Later wins on a tie: a dialog is rendered after the page it covers, and
  // the button being looked at is the dialog's.
  for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('button'))) {
    const rank = rankOf(labelOf(button), action);
    if (rank < 0 || rank > bestRank || !isUsable(button)) continue;
    best = button;
    bestRank = rank;
  }
  return best;
};

const useCtrlUUpdate = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      // code as well as key: a non-Latin layout can report another character.
      const key = event.key.toLowerCase();
      const action: Action | null =
        key === 's' || event.code === 'KeyS'
          ? 'save'
          : key === 'u' || event.code === 'KeyU'
            ? 'update'
            : key === 'p' || event.code === 'KeyP'
              ? 'print'
              : null;
      if (!action) return;

      // A screen's own useCtrlS already took it (or refused it while editing).
      if (event.defaultPrevented) return;

      const button = findButton(action);
      // Ctrl+S never opens the browser's "save page"; a Ctrl+U or Ctrl+P with
      // no such button on screen is left to the browser.
      if (button || action === 'save') event.preventDefault();
      if (!button || event.repeat) return;
      button.click();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
};

export default useCtrlUUpdate;
