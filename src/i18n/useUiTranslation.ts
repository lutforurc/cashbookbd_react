import { useLayoutEffect } from 'react';
import i18n from './index';

/**
 * Shows the app's fixed form words (labels, placeholders, option text, button
 * captions) in the screen's language.
 *
 * Editing every form's JSX is not realistic -- there are hundreds of screens and
 * the words repeat -- so this works on the rendered DOM, the same way
 * useLocalDigits maps digits. A dictionary in common.json -> uiLabel is keyed by
 * the English text; a text node or an attribute whose trimmed value is a key is
 * replaced, and everything else is left alone.
 *
 * Beyond exact words, a few Bangla word-order rules cover the endless
 * "Select X" / "Enter X" / "Search X" placeholders: the noun X is looked up
 * (case-insensitively) in the same glossary and the Bangla is built around it.
 *
 * The English original is kept on the node itself, so switching back to English
 * restores the page exactly. A MutationObserver re-applies it to content React
 * renders later: a row, a dropdown option, a reopened modal.
 *
 * Never inside script/style, a textarea, or a rich-text editor -- so no
 * user-entered data and no CSS is ever touched. `[data-no-i18n]` opts out.
 */
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const;
const SKIP = 'script,style,textarea,[contenteditable],[data-no-i18n]';

type TextNodeEx = Text & {
  __uiLabelOriginal?: string;
  __uiLabelTranslated?: string;
};
type ElementEx = Element & { __uiLabelAttrs?: Record<string, string> };
type Resolve = (key: string) => string | undefined;

/**
 * Glossaries the on-screen translator reads, lowest priority first. A page
 * heading is often the same words as its tab or menu, so merging all three lets
 * a heading like "Daily Account Book" follow the tab without a second entry;
 * uiLabel wins where the same English word is worded differently for a form.
 */
const LABEL_NAMESPACES = ['menuLabel', 'tabLabel', 'uiLabel'];

const readDict = (lang: string): Record<string, string> => {
  const merged: Record<string, string> = {};
  for (const ns of LABEL_NAMESPACES) {
    const dict = i18n.getResource(lang, 'common', ns) as
      | Record<string, string>
      | undefined;
    if (dict && typeof dict === 'object') Object.assign(merged, dict);
  }
  return merged;
};

const hasKeys = (dict: Record<string, string>) => Object.keys(dict).length > 0;

// True once anything has been translated, so an English screen does not walk
// the whole DOM looking for originals that were never written.
let dirty = false;

const edges = (value: string) => ({
  lead: (value.match(/^\s*/) || [''])[0],
  trail: (value.match(/\s*$/) || [''])[0],
});

/** Turn the glossary into a lookup: exact, case-insensitive, then word-order rules. */
const buildResolver = (dict: Record<string, string>): Resolve => {
  const lower: Record<string, string> = Object.create(null);
  for (const [key, value] of Object.entries(dict)) lower[key.toLowerCase()] = value;

  // The digit pass may already have turned "0" into "০"; the glossary is keyed in Latin digits.
  const latin = (text: string) => text.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const exact = (text: string) =>
    dict[text] ?? lower[text.toLowerCase()] ?? (/[০-৯]/.test(text) ? dict[latin(text)] ?? lower[latin(text).toLowerCase()] : undefined);
  const noun = (text: string) => lower[text.toLowerCase()] ?? (/[০-৯]/.test(text) ? lower[latin(text).toLowerCase()] : undefined);

  return (key: string) => {
    const direct = exact(key);
    if (direct) return direct;

    let m: RegExpExecArray | null;

    if ((m = /^Select\s+(.+)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} নির্বাচন করুন` : undefined;
    }
    if ((m = /^Enter\s+(.+)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} লিখুন` : undefined;
    }
    if ((m = /^Search\s+(.+)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} খুঁজুন` : undefined;
    }
    if (/^Add\s+New$/i.test(key)) return 'নতুন যোগ করুন';
    if ((m = /^Add\s+(.+)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} যোগ করুন` : undefined;
    }
    if ((m = /^All\s+(.+)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `সব ${n}` : undefined;
    }
    if ((m = /^Total\s+(.+)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `মোট ${n}` : undefined;
    }
    if ((m = /^(.+?)\s+No\.?$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} নং` : undefined;
    }
    if ((m = /^(.+?)\s+Number$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} নম্বর` : undefined;
    }
    if ((m = /^(.+?)\s+Qty\.?$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} সংখ্যা` : undefined;
    }
    if ((m = /^(.+?)\s*\(Tk\.\)$/i.exec(key))) {
      const n = noun(m[1]);
      return n ? `${n} (টাকা)` : undefined;
    }

    // Count phrases on the dashboard cards ("0 parties", "0 products · 0 on
    // hand", "Next 5 days"...). Digits may already be Bangla, so both sets are
    // accepted and kept as they came.
    // A permission name "<Subject> <Action>" (Bank Payment View, Sales Create...): the subject from
    // the glossary (whole, or word by word when every word is known), then the action.
    if ((m = /^(.+?)\s+(View|Create|Edit|Update|Delete|Manage|Approve|Approved|Print|Store|Run|Post|Unpost|Reverse|Upload|Cancel|Send|Mark|Receive|Generate|Assign|Asign|Clear|Reconcile|Convert|Issue)$/.exec(key))) {
      const actions: Record<string, string> = { View: 'দেখা', Create: 'তৈরি', Edit: 'সম্পাদনা', Update: 'হালনাগাদ', Delete: 'মোছা', Manage: 'পরিচালনা', Approve: 'অনুমোদন', Approved: 'অনুমোদিত', Print: 'প্রিন্ট', Store: 'সংরক্ষণ', Run: 'চালানো', Post: 'পোস্ট', Unpost: 'পোস্ট বাতিল', Reverse: 'উল্টানো', Upload: 'আপলোড', Cancel: 'বাতিল', Send: 'পাঠানো', Mark: 'চিহ্নিত', Receive: 'গ্রহণ', Generate: 'তৈরি', Assign: 'বরাদ্দ', Asign: 'বরাদ্দ', Clear: 'মোছা', Reconcile: 'সমন্বয়', Convert: 'রূপান্তর', Issue: 'ইস্যু' };
      const words = m[1].split(/\s+/);
      const subject = noun(m[1]) ?? (words.every((w) => noun(w)) ? words.map((w) => noun(w)).join(' ') : undefined);
      if (subject) return `${subject} ${actions[m[2]]}`;
    }

    // A clock reading ("০৭:৩২ AM", "১:২০ pm"), a full month name ("December ২০২৬") or
    // "of ১" from a page counter: only those parts are put in Bangla.
    if (/[0-9০-৯]{1,2}:[0-9০-৯]{2}(?::[0-9০-৯]{2})?\s?(AM|PM|am|pm)\b/.test(key)
      || /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+[0-9০-৯]{4}(?![0-9০-৯])/.test(key)) {
      const full: Record<string, string> = { January: 'জানুয়ারি', February: 'ফেব্রুয়ারি', March: 'মার্চ', April: 'এপ্রিল', May: 'মে', June: 'জুন', July: 'জুলাই', August: 'আগস্ট', September: 'সেপ্টেম্বর', October: 'অক্টোবর', November: 'নভেম্বর', December: 'ডিসেম্বর' };
      return key
        .replace(/([0-9০-৯]{1,2}:[0-9০-৯]{2}(?::[0-9০-৯]{2})?)\s?(AM|am)\b/g, '$1 পূর্বাহ্ণ')
        .replace(/([0-9০-৯]{1,2}:[0-9০-৯]{2}(?::[0-9০-৯]{2})?)\s?(PM|pm)\b/g, '$1 অপরাহ্ণ')
        .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)(?=\s+[0-9০-৯]{4}(?![0-9০-৯]))/g, (mon) => full[mon]);
    }
    if ((m = /^of\s+([0-9০-৯]+)$/.exec(key))) return `মোট ${m[1]}`;

    // A sample date such as "৩০ Dec ২০২৬": the month in Bangla, the rest as it is.
    if (/[0-9০-৯]{1,2}[ -](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ -][0-9০-৯]{2,4}/.test(key)) {
      const months: Record<string, string> = { Jan: 'জানু', Feb: 'ফেব্রু', Mar: 'মার্চ', Apr: 'এপ্রি', May: 'মে', Jun: 'জুন', Jul: 'জুলাই', Aug: 'আগ', Sep: 'সেপ্টে', Oct: 'অক্টো', Nov: 'নভে', Dec: 'ডিসে' };
      return key.replace(/([0-9০-৯]{1,2}[ -])(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?=[ -][0-9০-৯]{2,4})/g, (_all, day: string, mon: string) => day + months[mon]);
    }
    if ((m = /^([0-9০-৯]+)\s+days\s+—\s+([0-9০-৯]+)\s+weeks$/i.exec(key))) return `${m[1]} দিন — ${m[2]} সপ্তাহ`;
    if ((m = /^within\s+([0-9০-৯]+)\s+(minutes?|hours?|days?)$/i.exec(key))) {
      const w: Record<string, string> = { minute: 'মিনিটের', hour: 'ঘণ্টার', day: 'দিনের' };
      return `${m[1]} ${w[m[2].toLowerCase().replace(/s$/, '')]} মধ্যে`;
    }
    // "2 hours", "1 day", "30 minutes" -- a count with its unit, however a screen built it.
    if ((m = /^([0-9০-৯][0-9০-৯.,]*)\s+(minutes?|mins?|hours?|days?|weeks?|months?|years?)$/i.exec(key))) {
      const unit = m[2].toLowerCase().replace(/s$/, '');
      const word: Record<string, string> = { minute: 'মিনিট', min: 'মিনিট', hour: 'ঘণ্টা', day: 'দিন', week: 'সপ্তাহ', month: 'মাস', year: 'বছর' };
      return `${m[1]} ${word[unit] ?? m[2]}`;
    }
    if ((m = /^Next\s+([0-9০-৯]+)\s+days?$/i.exec(key))) return `পরবর্তী ${m[1]} দিন`;
    if ((m = /^falling due inside\s+([0-9০-৯]+)\s+days$/i.exec(key))) return `${m[1]} দিনের মধ্যে বকেয়া`;
    if ((m = /^([0-9০-৯]+)\s+installments?\s+falling due inside\s+([0-9০-৯]+)\s+days$/i.exec(key))) {
      return `${m[1]} কিস্তি ${m[2]} দিনের মধ্যে বকেয়া`;
    }
    if ((m = /^([0-9০-৯]+)\s+installments?\s+(past the due date|due today)$/i.exec(key))) {
      return `${m[1]} কিস্তি ${/due today/i.test(m[2]) ? 'আজ বকেয়া' : 'মেয়াদ শেষ হয়েছে'}`;
    }
    if ((m = /^across\s+([0-9০-৯]+)\s+part(?:y|ies)$/i.exec(key))) return `মোট ${m[1]} পক্ষ`;
    if ((m = /^([0-9০-৯]+)\s+part(?:y|ies)\s+over 60 days$/i.exec(key))) return `৬০ দিনের বেশি বকেয়া ${m[1]} পক্ষ`;
    if ((m = /^([0-9০-৯]+)\s+part(?:y|ies)$/i.exec(key))) return `${m[1]} পক্ষ`;
    if ((m = /^([0-9০-৯]+)%\s+over 60 days$/i.exec(key))) return `৬০ দিনের বেশি ${m[1]}%`;
    if ((m = /^([0-9০-৯]+)\s+products?\s*·\s*([0-9০-৯]+)\s+on hand$/i.exec(key))) {
      return `${m[1]} পণ্য · হাতে ${m[2]}`;
    }
    if ((m = /^([0-9০-৯]+)\s+products?$/i.exec(key))) return `${m[1]} পণ্য`;
    if ((m = /^Not sold in\s+([0-9০-৯]+)\s+days$/i.exec(key))) return `${m[1]} দিনে বিক্রি হয়নি`;
    if ((m = /^([0-9০-৯]+)%\s+of the godown$/i.exec(key))) return `গুদামের ${m[1]}%`;
    if ((m = /^([0-9০-৯]+)\s*d ago$/i.exec(key))) return `${m[1]} দিন আগে`;

    // Dashboard card workings that carry counts ("0 invoices · 0 billed",
    // "3 lines sitting still", "short on ৳1,200").
    if ((m = /^([0-9০-৯,.]+)\s+invoices?\s*[·•]\s*(.+?)\s+billed$/i.exec(key))) {
      return `${m[1]} ইনভয়েস · ${m[2]} বিল হয়েছে`;
    }
    if ((m = /^([0-9০-৯,.]+)\s+lines?\s+sitting still$/i.exec(key))) {
      return `${m[1]} লাইন নিষ্ক্রিয়`;
    }
    if ((m = /^(short|over)\s+on\s+(.+)$/i.exec(key))) {
      return `${m[2]} ${/^short$/i.test(m[1]) ? 'কম' : 'বেশি'}`;
    }

    return undefined;
  };
};

/** The translator's answer for one string ("Enter Father Name" -> "পিতার নাম লিখুন"), or undefined. */
const resolvers: Record<string, Resolve> = {};
export const uiTranslate = (text: string, lang: string): string | undefined => {
  if (!text || !lang || lang === 'en') return undefined;
  resolvers[lang] ??= buildResolver(readDict(lang));
  return resolvers[lang](text.trim());
};

const translateText = (node: Node, resolve: Resolve) => {
  if (node.nodeType !== Node.TEXT_NODE) return;
  const text = node as TextNodeEx;
  const parent = text.parentElement;
  if (!parent || parent.closest(SKIP)) return;

  const value = text.nodeValue || '';
  const key = value.trim();
  if (!key) return;

  const target = resolve(key);

  if (target) {
    const { lead, trail } = edges(value);
    const next = lead + target + trail;
    // English is the original every time it is (re)seen -- a fresh render, or
    // React resetting the node. Keep it so English can be put back later.
    text.__uiLabelOriginal = value;
    text.__uiLabelTranslated = next;
    if (value !== next) {
      text.nodeValue = next;
      dirty = true;
    }
    return;
  }

  // Not a key. If it is still our own translation, leave it; if React changed
  // it to something else, forget the stale original.
  if (text.__uiLabelTranslated !== undefined && value !== text.__uiLabelTranslated) {
    delete text.__uiLabelOriginal;
    delete text.__uiLabelTranslated;
  }
};

const translateElementAttrs = (el: Element, resolve: Resolve) => {
  if (el.closest(SKIP)) return;
  const node = el as ElementEx;

  for (const name of ATTRS) {
    const value = el.getAttribute(name);
    if (value == null) continue;
    const target = resolve(value.trim());
    if (!target || value === target) continue;

    if (!node.__uiLabelAttrs) node.__uiLabelAttrs = {};
    if (!(name in node.__uiLabelAttrs)) node.__uiLabelAttrs[name] = value;
    el.setAttribute(name, target);
    dirty = true;
  }
};

const walk = (root: Node, resolve: Resolve) => {
  if (root.nodeType === Node.TEXT_NODE) {
    translateText(root, resolve);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
    return;
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (el.closest(SKIP)) return;
    translateElementAttrs(el, resolve);
  }

  const elementWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) =>
      (node as Element).closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = elementWalker.nextNode(); n; n = elementWalker.nextNode()) {
    translateElementAttrs(n as Element, resolve);
  }

  const textWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      (node as Text).parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = textWalker.nextNode(); n; n = textWalker.nextNode()) translateText(n, resolve);
};

/** Put every translated node back to the English it held. */
const restore = (root: Node) => {
  const textWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = textWalker.nextNode(); n; n = textWalker.nextNode()) {
    const text = n as TextNodeEx;
    if (text.__uiLabelOriginal !== undefined) {
      text.nodeValue = text.__uiLabelOriginal;
      delete text.__uiLabelOriginal;
      delete text.__uiLabelTranslated;
    }
  }

  const elementWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  for (let n = elementWalker.nextNode(); n; n = elementWalker.nextNode()) {
    const el = n as ElementEx;
    if (!el.__uiLabelAttrs) continue;
    for (const [name, value] of Object.entries(el.__uiLabelAttrs)) el.setAttribute(name, value);
    delete el.__uiLabelAttrs;
  }
};

/** `language` is the resolved code from useLanguage(): 'en' or a local code. */
export const useUiTranslation = (language: string) => {
  // A layout effect, not a plain one: this pass rewrites the words React did
  // not label itself. As a plain effect it ran after the first paint, so the
  // screen showed the new labels with old English beside them, then changed
  // again -- two jumps. Here both land before the browser paints.
  useLayoutEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;

    const body = document.body;

    if (!language || language === 'en') {
      if (dirty) {
        restore(body);
        dirty = false;
      }
      return undefined;
    }

    let dict = readDict(language);
    let resolve = buildResolver(dict);
    if (hasKeys(dict)) walk(body, resolve);

    const onLoaded = (loaded?: unknown) => {
      if (typeof loaded === 'string' && loaded !== language) return;
      dict = readDict(language);
      resolve = buildResolver(dict);
      if (hasKeys(dict)) walk(body, resolve);
    };
    i18n.on('loaded', onLoaded);

    // Batch new content to one pass per frame so a table that fills 200 rows
    // does not trigger 200 walks.
    let scheduled = false;
    const queue = new Set<Node>();
    const flush = () => {
      scheduled = false;
      queue.forEach((node) => {
        if (node.isConnected) walk(node, resolve);
      });
      queue.clear();
    };
    const schedule = (node: Node) => {
      queue.add(node);
      if (scheduled) return;
      scheduled = true;
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flush);
      else setTimeout(flush, 0);
    };

    const observer = new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === 'characterData') {
          translateText(change.target, resolve);
        } else if (change.type === 'attributes') {
          translateElementAttrs(change.target as Element, resolve);
        } else {
          change.addedNodes.forEach(schedule);
        }
      }
    });

    observer.observe(body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });

    return () => {
      observer.disconnect();
      i18n.off('loaded', onLoaded);
    };
  }, [language]);
};
