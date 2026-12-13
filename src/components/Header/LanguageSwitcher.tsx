import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../i18n/useLanguage';
import { warmLocalFont } from '../../i18n/warmFont';

/**
 * English | বাংলা, in the header.
 *
 * Only drawn when the company has a local language switched on; when it has
 * not, this returns nothing at all and the header is exactly what it was
 * before Phase 1. The active half is filled with the app's primary colour.
 */
const LanguageSwitcher = () => {
  const { t } = useTranslation('common');
  const { code, options, setLanguage, localCode } = useLanguage();

  const activeIndex = Math.max(
    options.findIndex((option) => option.code === code),
    0,
  );

  // The lit pill sits on the chosen button as the button actually measures.
  // It used to assume equal halves, but a phone's header squeezes the halves
  // unequal ("EN" beside "বাংলা"), and the pill then covered neither.
  // offsetLeft is a physical position, so this holds in right-to-left too.
  const groupRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return undefined;
    const place = () => {
      const button = buttonRefs.current[activeIndex];
      if (button) setPill({ left: button.offsetLeft, width: button.offsetWidth });
    };
    place();
    // The header changes width with the window, and the labels with the font.
    const observer = new ResizeObserver(place);
    observer.observe(group);
    return () => observer.disconnect();
  }, [activeIndex, options.length]);

  // Have the Bangla font in the browser before the first press (see warmFont).
  useEffect(() => {
    warmLocalFont(localCode);
  }, [localCode]);

  if (!localCode || options.length < 2) return null;

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={t('language.label')}
      // Equal halves from sm (w-max lets the 1fr columns grow to the widest
      // label); on a phone the halves take their own label's width, since
      // equal ones overflow a 375px header by a pixel. max-content, not 0, so a
      // squeezed header can never cut a label short.
      // Modern: the header is the same navy as the primary colour, so the lit
      // pill is white with navy ink on a frosted track (owner, 7 Dec 2026).
      className="relative inline-grid items-center rounded-full border sm:w-max border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-0.5 modern:border-white/30 modern:bg-white/15 modern:backdrop-blur-sm"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(max-content, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0.5 rounded-full bg-[rgb(var(--c-primary))] shadow-sm transition-[left,width] duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none modern:bg-white"
        style={
          pill
            ? { left: pill.left, width: pill.width }
            : {
                width: `calc((100% - 4px) / ${options.length})`,
                insetInlineStart: `calc(2px + (100% - 4px) * ${activeIndex} / ${options.length})`,
              }
        }
      />
      {options.map((option, index) => {
        const active = index === activeIndex;
        // Below 375px "English" alone is wider than the local name beside it,
        // and the header has no room for it: the language code stands in. The
        // full name stays the button's accessible name.
        const short = option.code === 'en' ? option.code.toUpperCase() : null;

        return (
          <button
            key={option.choice}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            aria-pressed={active}
            aria-label={option.label}
            title={option.label}
            onClick={() => setLanguage(option.choice)}
            className={`relative z-10 whitespace-nowrap rounded-full px-2 py-1 text-center text-xs font-semibold transition-colors duration-300 sm:px-3 ${
              active
                ? 'text-white modern:text-[rgb(var(--c-header))]'
                : 'text-[rgb(var(--c-text-muted))] hover:text-[rgb(var(--c-text))] modern:text-white/75 modern:hover:text-white'
            }`}
          >
            {short ? (
              <>
                <span className="2xsm:hidden">{short}</span>
                <span className="hidden 2xsm:inline">{option.label}</span>
              </>
            ) : (
              option.label
            )}
          </button>
        );
      })}
    </div>
  );
};

export default LanguageSwitcher;
