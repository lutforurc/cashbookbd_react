import { RefObject, useEffect } from 'react';
import { toLocalDigits } from './mapper';

type DigitNode = Node & {
  __latin?: string;
  __local?: string;
  // useUiTranslation's bookkeeping on the same node, kept in step below.
  __uiLabelOriginal?: string;
  __uiLabelTranslated?: string;
};

/**
 * Shows every digit inside `ref` as a Bangla digit while `on`.
 *
 * Works on the rendered text, not on the figures, so the hundred-odd amount
 * and date formatters in a report stay untouched and nothing that is parsed
 * back (inputs, values) ever holds a Bangla digit. Watches for re-renders, so
 * a new report or a reopened modal converts too. Switching off puts the Latin
 * digits back: React does not rewrite a text node whose value did not change.
 * ponytail: text nodes only -- input values and portalled modals keep Latin
 * digits; move the conversion into the formatters if those need it.
 */
/** Never inside <style>/<script>, nor where a block opts out with [data-no-i18n]. */
const SKIP = 'style, script, [data-no-i18n]';

export const useLocalDigits = (ref: RefObject<HTMLElement | null>, on: boolean) => {
  useEffect(() => {
    const root = ref.current;
    if (!root || !on) return undefined;

    const convertText = (text: DigitNode) => {
      // [data-no-i18n] opts out here as it does from useUiTranslation: a paper printed in English keeps its digits.
      if (text.parentElement?.closest(SKIP)) return;
      const value = text.nodeValue || '';
      if (!/[0-9]/.test(value)) return;
      const local = toLocalDigits(value, 'local');
      // ⚠️ Nothing to change, nothing written: English left as it is ("SenseFace
      // 7B") keeps Latin digits, and writing the same text back is itself a
      // mutation -- the observer would answer it forever and freeze the page.
      if (local === value) return;
      text.__latin = value;
      text.__local = local;
      if (text.__uiLabelTranslated === value) text.__uiLabelTranslated = local;
      text.nodeValue = local;
    };

    const convert = (node: Node) => {
      // A changed text node is itself the target; a walker only visits children.
      if (node.nodeType === Node.TEXT_NODE) {
        convertText(node);
        return;
      }

      // Never inside <style>/<script>: a print sheet's `@page { size: 210mm
      // 297mm }` turned into Bangla digits is invalid, and the page went
      // landscape.
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
        acceptNode: (text) =>
          text.parentElement?.closest(SKIP)
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT,
      });
      for (let text = walker.nextNode(); text; text = walker.nextNode()) convertText(text);
    };

    convert(root);
    const observer = new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === 'characterData') convert(change.target);
        change.addedNodes.forEach(convert);
      }
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n as DigitNode;
        if (text.__latin === undefined) continue;
        // Only what we wrote: React may already have put newer text there.
        if (text.nodeValue === text.__local) text.nodeValue = text.__latin;
        if (text.__uiLabelOriginal === text.__local) text.__uiLabelOriginal = text.__latin;
        delete text.__latin;
        delete text.__local;
      }
    };
  }, [ref, on]);
};
