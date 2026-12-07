import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiArrowDown, FiArrowUp, FiChevronDown, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import httpService from '../../services/httpService';
import { API_CUSTOMER_BALANCE_RANGES_URL } from '../../services/apiRoutes';
import { FIELD_LABEL, fieldClass } from '../../../theme/fieldStyles';
import { buttonClass, iconButtonQuiet } from '../../../theme/buttonStyles';
import { SURFACE } from '../../../theme/surfaceStyles';
import { Input } from '../../utils/fields/FormControls';

/**
 * The balance ranges beside the Customer/Supplier list's search box.
 *
 * A range is only a shorthand for what the box already understands --
 * "> 0 and < 1000" -- so picking one writes that text into the box and searches;
 * the server's PartyController::balanceComparisons does the narrowing. The
 * branch's own list lives in `metas` (customer_balance_ranges); until one is
 * saved the defaults below are offered.
 */
export type BalanceRange = { name: string; from: number | null; to: number | null };

const MAX_RANGES = 20;

const DEFAULTS: { key: string; from: number | null; to: number | null }[] = [
  { key: 'allDue', from: 0, to: null },
  { key: 'r0to1k', from: 0, to: 1000 },
  { key: 'r1kto10k', from: 1000, to: 10000 },
  { key: 'r10kto1l', from: 10000, to: 100000 },
  { key: 'over1l', from: 100000, to: null },
  { key: 'advance', from: null, to: 0 },
];

export const defaultBalanceRanges = (t: (key: string) => string): BalanceRange[] =>
  DEFAULTS.map(({ key, from, to }) => ({ name: t(`balanceRanges.${key}`), from, to }));

/** What a range types into the search box. Plain numbers, no separators. */
export const balanceRangeExpression = ({ from, to }: BalanceRange): string =>
  [from !== null ? `> ${from}` : null, to !== null ? `< ${to}` : null].filter(Boolean).join(' and ');

/** The branch's saved list, or the defaults while it has none. */
export const useBalanceRanges = () => {
  const { t, i18n } = useTranslation('common');
  const [saved, setSaved] = useState<BalanceRange[]>([]);

  useEffect(() => {
    httpService
      .get(API_CUSTOMER_BALANCE_RANGES_URL)
      .then((response) => {
        const list = response?.data?.data?.data;
        setSaved(Array.isArray(list) ? list : []);
      })
      .catch(() => setSaved([])); // the defaults still work
  }, []);

  // A saved row that is still one of the defaults -- same limits, and its name
  // is that default's name in ANY language -- shows in the current language.
  // Saving the list stores names as typed, so a branch saved in English would
  // otherwise keep "All due" on a Bangla screen.
  const shown = saved.map((row) => {
    const d = DEFAULTS.find((x) => x.from === row.from && x.to === row.to);
    if (!d) return row;
    const key = `balanceRanges.${d.key}`;
    const names = Object.keys(i18n.store.data).map((lng) => i18n.t(key, { lng, ns: 'common' }));
    return names.includes(row.name) ? { ...row, name: t(key) } : row;
  });

  return { ranges: saved.length ? shown : defaultBalanceRanges(t), setSaved };
};

// A from/to box: Bangla digits and thousand separators are accepted, blank is no limit.
const readBound = (raw: string): number | null => {
  const text = raw.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/,/g, '').trim();
  return text === '' ? null : Number(text);
};

type DraftRow = { name: string; from: string; to: string };
const toDraft = (r: BalanceRange): DraftRow => ({
  name: r.name,
  from: r.from === null ? '' : String(r.from),
  to: r.to === null ? '' : String(r.to),
});

interface Props {
  ranges: BalanceRange[];
  canEdit: boolean;
  onPick: (expression: string) => void;
  onSaved: (ranges: BalanceRange[]) => void;
}

const BalanceRangeMenu: React.FC<Props> = ({ ranges, canEdit, onPick, onSaved }) => {
  const { t } = useTranslation('common');
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const [draft, setDraft] = useState<DraftRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const close = (refocus = false) => {
    setPos(null);
    if (refocus) buttonRef.current?.focus();
  };

  // ⚠️ fixed, because the filter row is an overflow-x-auto box that would clip
  // an absolute panel -- the same reason the row action menu is fixed.
  const open = () => {
    const rect = buttonRef.current!.getBoundingClientRect();
    setPos({ position: 'fixed', top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
  };

  useEffect(() => {
    if (!pos) return undefined;
    panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const inside = (target: Node) =>
      Boolean(panelRef.current?.contains(target) || buttonRef.current?.contains(target));
    const onPointerDown = (e: MouseEvent) => {
      if (!inside(e.target as Node)) close();
    };
    const onScroll = (e: Event) => {
      if (!panelRef.current?.contains(e.target as Node)) close();
    };
    const onResize = () => close();
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [pos]);

  const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      close();
    }
    // ⚠️ Enter is the menu item's own click; stopped here so the filter row's
    // Enter-to-search does not run a second search with the old box text.
    if (e.key === 'Enter') e.stopPropagation();
  };

  const pick = (range: BalanceRange) => {
    close(true);
    onPick(balanceRangeExpression(range));
  };

  // ── the Arrange dialog ──
  useEffect(() => {
    if (!draft) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDraft(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [draft !== null]);

  const setRow = (i: number, field: keyof DraftRow, value: string) =>
    setDraft((rows) => rows!.map((row, j) => (j === i ? { ...row, [field]: value } : row)));

  const moveRow = (i: number, step: number) =>
    setDraft((rows) => {
      const next = [...rows!];
      [next[i], next[i + step]] = [next[i + step], next[i]];
      return next;
    });

  const save = async () => {
    const rows: BalanceRange[] = [];
    for (const [i, row] of draft!.entries()) {
      const n = i + 1;
      const from = readBound(row.from);
      const to = readBound(row.to);
      if (!row.name.trim()) return toast.error(t('balanceRanges.errName', { n }));
      if (Number.isNaN(from) || Number.isNaN(to)) return toast.error(t('balanceRanges.errNumber', { n }));
      if (from === null && to === null) return toast.error(t('balanceRanges.errLimit', { n }));
      if (from !== null && to !== null && from >= to) return toast.error(t('balanceRanges.errOrder', { n }));
      rows.push({ name: row.name.trim(), from, to });
    }

    // The defaults as they stand are saved as nothing, so they keep following
    // the reader's language instead of freezing in the one they were saved in.
    const sameAsDefaults = JSON.stringify(rows) === JSON.stringify(defaultBalanceRanges(t));

    setSaving(true);
    try {
      // Negative bounds are real here (an advance below -5,000), so the
      // client-side negative guard is told to let them through.
      const response = await httpService.post(
        API_CUSTOMER_BALANCE_RANGES_URL,
        { ranges: sameAsDefaults ? [] : rows },
        { allowNegativeValues: true } as any,
      );
      const list = response?.data?.data?.data;
      onSaved(Array.isArray(list) ? list : []);
      toast.success(t('balanceRanges.saved'));
      setDraft(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('balanceRanges.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const itemClass =
    'block w-full px-3 py-1.5 text-left text-sm text-[rgb(var(--c-text))] hover:bg-[rgb(var(--c-page))] focus:bg-[rgb(var(--c-page))] focus:outline-none';

  return (
    <>
      {/* Joined to the box's right edge: the same field surface, no left border. */}
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        aria-label={t('balanceRanges.button')}
        title={t('balanceRanges.button')}
        onClick={() => (pos ? close() : open())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !pos) {
            e.preventDefault();
            open();
          }
        }}
        className={fieldClass(undefined, 'border-l-0 px-2! flex shrink-0 items-center')}
      >
        <FiChevronDown size={15} />
      </button>

      {pos && (
        <div
          ref={panelRef}
          role="menu"
          style={pos}
          onKeyDown={onMenuKeyDown}
          className={`${SURFACE} z-[1000] min-w-56 max-w-[calc(100vw-16px)] border border-[rgb(var(--c-border))] py-1 shadow-xl`}
        >
          {ranges.map((range, i) => (
            <button key={i} type="button" role="menuitem" tabIndex={-1} className={itemClass} onClick={() => pick(range)}>
              {range.name}
            </button>
          ))}
          {canEdit && (
            <>
              <div className="my-1 border-t border-[rgb(var(--c-border))]" />
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={`${itemClass} text-[rgb(var(--c-text-muted))]!`}
                onClick={() => {
                  close();
                  setDraft(ranges.map(toDraft));
                }}
              >
                {t('balanceRanges.arrange')}
              </button>
            </>
          )}
        </div>
      )}

      {draft && (
        <div
          className="fixed inset-0 z-[10001] flex items-start justify-center bg-black/40 px-4 pt-24"
          // ⚠️ Enter in the dialog's boxes must not reach the filter row behind it.
          onKeyDown={(e) => e.stopPropagation()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('balanceRanges.title')}
            className={`${SURFACE} w-[640px] max-w-full border border-[rgb(var(--c-border))] shadow-xl`}
          >
            <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-head))] px-4 py-3">
              <h2 className={`${FIELD_LABEL} text-sm font-semibold`}>{t('balanceRanges.title')}</h2>
              <button
                type="button"
                className={iconButtonQuiet()}
                onClick={() => setDraft(null)}
                aria-label={t('balanceRanges.cancel')}
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-auto p-4">
              <div className={`${FIELD_LABEL} mb-1 grid grid-cols-[1fr_7rem_7rem_6rem] gap-2 text-sm font-medium`}>
                <span>{t('balanceRanges.name')}</span>
                <span>{t('balanceRanges.from')}</span>
                <span>{t('balanceRanges.to')}</span>
                <span />
              </div>
              {draft.map((row, i) => (
                <div key={i} className="mb-2 grid grid-cols-[1fr_7rem_7rem_6rem] items-center gap-2">
                  <Input
                    className={fieldClass(undefined, 'w-full')}
                    value={row.name}
                    maxLength={50}
                    aria-label={t('balanceRanges.name')}
                    onChange={(e) => setRow(i, 'name', e.target.value)}
                  />
                  <Input
                    className={fieldClass(undefined, 'w-full text-right')}
                    value={row.from}
                    inputMode="decimal"
                    placeholder={t('balanceRanges.noLimit')}
                    aria-label={t('balanceRanges.from')}
                    onChange={(e) => setRow(i, 'from', e.target.value)}
                  />
                  <Input
                    className={fieldClass(undefined, 'w-full text-right')}
                    value={row.to}
                    inputMode="decimal"
                    placeholder={t('balanceRanges.noLimit')}
                    aria-label={t('balanceRanges.to')}
                    onChange={(e) => setRow(i, 'to', e.target.value)}
                  />
                  <div className="flex">
                    <button type="button" className={iconButtonQuiet()} disabled={i === 0} onClick={() => moveRow(i, -1)} title={t('balanceRanges.moveUp')} aria-label={t('balanceRanges.moveUp')}>
                      <FiArrowUp size={15} />
                    </button>
                    <button type="button" className={iconButtonQuiet()} disabled={i === draft.length - 1} onClick={() => moveRow(i, 1)} title={t('balanceRanges.moveDown')} aria-label={t('balanceRanges.moveDown')}>
                      <FiArrowDown size={15} />
                    </button>
                    <button type="button" className={iconButtonQuiet('danger')} onClick={() => setDraft(draft.filter((_, j) => j !== i))} title={t('balanceRanges.remove')} aria-label={t('balanceRanges.remove')}>
                      <FiTrash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
              <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('balanceRanges.help')}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  className={buttonClass('outline', 'px-3 text-sm')}
                  disabled={draft.length >= MAX_RANGES}
                  onClick={() => setDraft([...draft, { name: '', from: '', to: '' }])}
                >
                  <FiPlus className="mr-1" /> {t('balanceRanges.add')}
                </button>
                <button
                  type="button"
                  className={buttonClass('outline', 'px-3 text-sm')}
                  onClick={() => setDraft(defaultBalanceRanges(t).map(toDraft))}
                >
                  {t('balanceRanges.reset')}
                </button>
              </div>
              <div className="flex gap-2">
                <button type="button" className={buttonClass('ghost', 'px-3 text-sm')} onClick={() => setDraft(null)}>
                  {t('balanceRanges.cancel')}
                </button>
                <button type="button" className={buttonClass('default', 'px-4 text-sm')} disabled={saving} onClick={save}>
                  {t('balanceRanges.save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default BalanceRangeMenu;
