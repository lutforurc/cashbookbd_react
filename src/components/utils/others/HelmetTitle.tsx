import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { isModuleOn } from '../../modules/branch/branchModules';
import TutorialVideoLink, { deriveScreenKey } from './TutorialVideoLink';
import HelpButton from '../../help/HelpButton';
import { helpTopicForPath } from '../../help/helpTopicForPath';

/** What the browser tab says when no screen has named itself. */
export const APP_TAB_TITLE = 'CashBookBD';

/**
 * A title in the screen's language, from the same glossary the on-screen
 * translator reads (menu, tab and form words). The tab title lives in <head>,
 * which that translator never walks, so it is looked up here instead.
 */
const localTitle = (i18n: any, title: string): string => {
  const lang = i18n?.language || 'en';
  if (!title || lang === 'en') return title;
  const key = title.trim();
  for (const ns of ['uiLabel', 'tabLabel', 'menuLabel']) {
    const dict = i18n.getResource?.(lang, 'common', ns) as Record<string, string> | undefined;
    if (!dict) continue;
    if (dict[key]) return dict[key];
    const hit = Object.keys(dict).find((k) => k.toLowerCase() === key.toLowerCase());
    if (hit) return dict[hit];
  }
  return title;
};

/**
 * Keeps the browser tab's title on this screen, and gives it back when the
 * screen goes.
 *
 * ⚠️ IT GIVES IT BACK. A screen that set document.title and left it -- the
 * customer sign-in, say -- used to name every later screen that had no title of
 * its own ("Customer Login" over a module-off page). On leaving, the tab reads
 * the app's name again until the next screen names itself.
 *
 * With a heading, the tab copies the heading's text as it is drawn, so it says
 * exactly what the screen says, in its language, after the translator has run.
 */
/**
 * The screens that have named the tab, newest last. Only the newest writes it,
 * and when it goes the one before it speaks again: during a navigation the new
 * screen mounts before the old one unmounts, and the old one's goodbye must not
 * rename the tab the new one has just named.
 */
const titleOwners: Array<() => void> = [];

export const useTabTitle = (title: string | null | undefined, heading?: React.RefObject<HTMLElement | null>) => {
  const { i18n } = useTranslation();

  useEffect(() => {
    const fallback = localTitle(i18n, String(title || '').trim());
    const write = () => {
      const drawn = heading?.current?.textContent?.replace(/\s+/g, ' ').trim();
      document.title = drawn || fallback || APP_TAB_TITLE;
    };
    const apply = () => {
      if (titleOwners[titleOwners.length - 1] === apply) write();
    };
    titleOwners.push(apply);
    apply();
    // The translator rewrites the heading a frame later, and again on a
    // language switch: follow it.
    const frame = requestAnimationFrame(apply);
    const node = heading?.current;
    const observer = node ? new MutationObserver(apply) : null;
    observer?.observe(node as Node, { subtree: true, childList: true, characterData: true });

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      const at = titleOwners.indexOf(apply);
      if (at >= 0) titleOwners.splice(at, 1);
      const previous = titleOwners[titleOwners.length - 1];
      if (previous) previous();
      else document.title = APP_TAB_TITLE;
    };
  }, [title, i18n.language, heading]);
};

interface HelmetParam {
  title: string | null;
  /**
   * Anything that belongs beside the heading -- a screen's own switch, say.
   * It rides in the same centred row, immediately to the right of the text,
   * rather than among the toolbar fields below where its caption reads as if
   * it labelled the neighbouring field.
   */
  children?: React.ReactNode;
  /**
   * Overrides the route-derived key for the walkthrough link.
   *
   * Needed only where one route renders several different forms -- a cash
   * payment is a trading, general or head-office screen depending on the
   * branch, and each earns its own recording. Everywhere else the route is
   * the screen, and leaving this off is right.
   */
  screen?: string;
  /**
   * Names the help topic when the route alone cannot.
   *
   * A tabbed screen (Assets) holds several topics on one route; it passes the
   * one its open tab belongs to. Left off, the topic is read from the route.
   */
  helpTopic?: string;
  /** Sits at the left end of the title row (a Back button), so it costs no line of its own. */
  left?: React.ReactNode;
}

/**
 * A screen's heading, its browser tab title, and its walkthrough link.
 *
 * The link lives here rather than in each screen because every screen already
 * renders this: adding one to a new form is nothing to remember, and a screen
 * the video list has never seen registers itself the first time a platform
 * operator opens it. See TutorialVideoLink.
 */
const HelmetTitle: React.FC<HelmetParam> = ({ title = '', screen, children, helpTopic, left }) => {
  // useLocation, not window.location. The browser URL changes the moment a
  // navigation starts, so a screen that navigates away -- a form redirecting to
  // its list after a save -- could render once more and read the path it was
  // leaving for. The router hands the path over with the element swap instead,
  // which is what registered "Edit Branch" against the branch list route once.
  const { pathname } = useLocation();
  const screenKey = screen || deriveScreenKey(pathname);
  const topic = helpTopic ?? helpTopicForPath(pathname);
  // Help switched off for the branch: no "?" on any screen either (owner, 4 Dec 2026).
  const helpOn = isModuleOn(useSelector((s: any) => s.settings?.data?.branch), 'help');

  // The dashboards draw their own header, so the centred heading is left out
  // for them. The test used to be the English words only, which is why a
  // Bangla screen still showed "ড্যাশবোর্ড" there: compare with the same
  // labels in the screen's own language as well.
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hideHeading =
    title === 'Dashboard' ||
    title === 'Construction Dashboard' ||
    (!!title && (title === t('stockUi.dash.dashboard') || title === t('stockUi.constructionDash.title')));

  useTabTitle(title, hideHeading ? undefined : headingRef);

  return (
    <div>

      {!hideHeading &&
        (<div className={`relative flex flex-wrap items-center justify-center gap-2 ${left ? 'min-h-10' : ''}`}>
          {/* Phones: its own line under the title; wider screens: the row's left end. */}
          {left ? <div className="order-last w-full md:absolute md:left-0 md:top-1/2 md:w-auto md:-translate-y-1/2">{left}</div> : null}
          <h1 ref={headingRef} className="text-xl text-black-2 dark:text-[rgb(var(--c-text))] font-bold">
            {title}
          </h1>
          <TutorialVideoLink screen={screenKey} title={String(title || '')} />
          {/* One help button for every screen, in the title row beside the
              video link. The dialog it opens is the layout's single modal. */}
          {topic && helpOn ? <HelpButton topic={topic} /> : null}
          {children}
        </div>)
      }
    </div>
  );
};

export default HelmetTitle;
