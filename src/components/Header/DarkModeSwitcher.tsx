import { useTranslation } from 'react-i18next';
import { buttonClass } from '../../theme/buttonStyles';
import { applyMode, useLook } from '../../theme/design';
import type { ModeChoice } from '../../theme/design';
import { choiceOf } from '../../theme/look';

/**
 * Light / Dark / Modern, as three segments with the one in force filled.
 *
 * It was a two-way switch until the new design arrived. The looks are one at a
 * time (theme/look.ts): Modern (`off` in the code) is the new design, and Light or Dark leave it for
 * the classic one in that mode.
 *
 * Three real buttons, so Tab and Enter/Space work with nothing written for
 * them; `aria-pressed` says which one is in force. The colours are the shared
 * button variants, so they follow the theme and the dark zone this menu can
 * sit in.
 */
const SEGMENT = 'h-5! rounded-full px-1.5 text-xs focus-visible:ring-2 focus-visible:ring-focus/40';

const DarkModeSwitcher = () => {
  const { t } = useTranslation('common');
  const current = choiceOf(useLook());

  const choices: Array<[ModeChoice, string]> = [
    ['light', t('uiLabel.Light')],
    ['dark', t('uiLabel.Dark')],
    ['off', t('uiLabel.Modern')],
  ];

  return (
    <div
      role="group"
      aria-label={t('uiLabel.Mode')}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[rgb(var(--c-border-strong))] p-0.5"
    >
      {choices.map(([choice, label]) => (
        <button
          key={choice}
          type="button"
          aria-pressed={choice === current}
          onClick={() => applyMode(choice)}
          className={buttonClass('ghost', choice === current ? `${SEGMENT} bg-[rgb(var(--c-segment))]! text-white!` : SEGMENT)}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

export default DarkModeSwitcher;
