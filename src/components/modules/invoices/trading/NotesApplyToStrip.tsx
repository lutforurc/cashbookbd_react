import React from 'react';
import { FiColumns, FiCopy, FiShoppingCart, FiTag } from 'react-icons/fi';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { useTooltip } from '../../../utils/others/useTooltip';
import { useTranslation } from 'react-i18next';

export type NotesApplyTo = 'purchase' | 'sales' | 'both' | 'separate';

interface Choice {
  value: NotesApplyTo;
  label: string;
  icon: React.ReactNode;
  hint: string;
}

const CHOICES: Choice[] = [
  { value: 'both', label: 'uiLabel.Both', icon: <FiCopy className="h-4 w-4" />, hint: 'invoiceUi.notesHintBoth' },
  { value: 'purchase', label: 'invoiceUi.purchase', icon: <FiShoppingCart className="h-4 w-4" />, hint: 'invoiceUi.notesHintPurchase' },
  { value: 'sales', label: 'invoiceUi.sales', icon: <FiTag className="h-4 w-4" />, hint: 'invoiceUi.notesHintSales' },
  { value: 'separate', label: 'invoiceUi.separate', icon: <FiColumns className="h-4 w-4" />, hint: 'invoiceUi.notesHintSeparate' },
];

/**
 * Below 290px of column the four words do not fit beside "Notes", so the
 * button shows its icon and says its name in the app's own tooltip. The
 * strip's cell must be a `@container` for the switch to happen.
 *
 * 16px icons in a 24px strip: 12px ones read as specks (owner, 2026-09-23).
 * Icon-only the strip is 114px, which is why the Notes column of the
 * Combined Invoice is a quarter wider than its two neighbours.
 */
const StripButton: React.FC<{ choice: Choice; active: boolean; onPick: (value: NotesApplyTo) => void }> = ({
  choice,
  active,
  onPick,
}) => {
  const { t } = useTranslation();
  const label = t(choice.label);
  const { anchorProps, tooltip } = useTooltip<HTMLButtonElement>(
    <>
      <span className="font-semibold">{label}</span> — {t(choice.hint)}
    </>,
  );

  return (
    <>
      <Button
        type="button"
        {...anchorProps}
        onClick={() => onPick(choice.value)}
        aria-label={label}
        aria-pressed={active}
        // h-full!, because this strip is 20px and a button stands at the
        // shared control height unless it says otherwise.
        className={`h-full! shrink-0 whitespace-nowrap px-1.5 transition @min-[290px]:px-2 ${
          active
            ? 'bg-blue-600 text-white'
            : 'text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-700'
        }`}
      >
        <span className="inline-flex items-center @min-[290px]:hidden">{choice.icon}</span>
        <span className="hidden @min-[290px]:inline">{label}</span>
      </Button>
      {tooltip}
    </>
  );
};

/**
 * Where the Combined Invoice's note goes: both vouchers, one of them, or a
 * different note on each.
 */
const NotesApplyToStrip: React.FC<{ value: NotesApplyTo; onChange: (value: NotesApplyTo) => void }> = ({
  value,
  onChange,
}) => (
  <div className="inline-flex h-6 shrink-0 overflow-hidden rounded-none border border-slate-500 bg-slate-100 text-[11px] font-semibold leading-none dark:border-slate-600 dark:bg-slate-800">
    {CHOICES.map((choice) => (
      <StripButton key={choice.value} choice={choice} active={value === choice.value} onPick={onChange} />
    ))}
  </div>
);

export default NotesApplyToStrip;
