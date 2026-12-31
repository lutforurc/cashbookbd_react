import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A tab's content that does not blank on a tab change.
 *
 * When `switchKey` changes (the chosen tab, the route), the screen as it was is
 * kept on show as a still copy, under a running bar, while the new one draws
 * hidden beneath. Once the new one has no loader (common/Loader carries
 * data-app-loader) and has stopped changing for a moment -- its data is in --
 * the copy fades out and the new one fades in. Capped, so a screen that keeps
 * changing still shows.
 *
 * ⚠️ OPACITY ONLY, NEVER A TRANSFORM, on the pane: a transform would make it the
 * box a `fixed` Loader fills. And it hides at once (a fade-out let the new
 * screen's loader show through), fading in only.
 */
const HeldPane = ({
  switchKey,
  children,
  className = '',
  bar = true,
}: {
  switchKey: unknown;
  children: ReactNode;
  className?: string;
  /** Off for a second pane of the same switch: one running bar is enough. */
  bar?: boolean;
}) => {
  const paneRef = useRef<HTMLDivElement>(null);
  // State, not a ref: a render React throws away (a lazy screen still
  // downloading, in the router's transition) must not count as the switch.
  const [shownKey, setShownKey] = useState(switchKey);
  const [ghost, setGhost] = useState<string | null>(null);
  const [fading, setFading] = useState(false);
  // Bumped on every switch, so a second click restarts the wait.
  const [round, setRound] = useState(0);

  // Read in render, before React rewrites the pane: the DOM still holds the
  // screen being left.
  if (shownKey !== switchKey) {
    setShownKey(switchKey);
    const pane = paneRef.current;
    if (ghost !== null) {
      setRound((n) => n + 1);
      setFading(false);
    } else if (pane && pane.innerHTML) {
      // A screen caught mid-refresh still shows: its loader is left out of the copy.
      const copy = pane.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[data-app-loader]').forEach((node) => node.remove());
      setGhost(copy.innerHTML);
      setFading(false);
      setRound((n) => n + 1);
    }
  }

  useEffect(() => {
    if (ghost === null || !paneRef.current) return;
    const pane = paneRef.current;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    let fade: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setFading(true);
      fade = setTimeout(() => {
        setGhost(null);
        setFading(false);
      }, 200);
    };
    const settle = () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        if (!pane.querySelector('[data-app-loader]')) finish();
      }, 180);
    };
    const observer = new MutationObserver(settle);
    observer.observe(pane, { childList: true, subtree: true, characterData: true });
    settle();
    const cap = setTimeout(finish, 8000);
    return () => {
      observer.disconnect();
      clearTimeout(quiet);
      clearTimeout(cap);
      clearTimeout(fade);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost === null, round]);

  const holding = ghost !== null && !fading;

  return (
    <div className={`relative ${className}`}>
      {ghost !== null && (
        <>
          {bar && <div className="tab-switch-bar pointer-events-none absolute -top-2 left-0 z-10 h-0.5 w-full overflow-hidden rounded-full" />}
          <div
            aria-hidden
            inert
            className={`pointer-events-none absolute inset-x-0 top-0 transition-opacity duration-200 ${fading ? 'opacity-0' : 'opacity-100'}`}
            dangerouslySetInnerHTML={{ __html: ghost }}
          />
        </>
      )}
      <div ref={paneRef} className={holding ? 'pointer-events-none opacity-0' : 'opacity-100 transition-opacity duration-200'}>
        {children}
      </div>
    </div>
  );
};

export default HeldPane;
