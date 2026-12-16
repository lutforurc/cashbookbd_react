import { confirmDialog } from '../../utils/components/confirmDialog';
import { ICON_BUTTON_QUIET, iconButtonQuiet } from '../../../theme/buttonStyles';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiClipboard, FiPlus, FiSave, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import { Textarea } from '../../utils/fields/FormControls';
import { FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { hasPermission } from '../../utils/permissionChecker';
import { destroyHsCode, getHsCodes, saveHsCodes } from './importSlice';
import { IMPORT_HS_RATES, dateFromIso, isoFromDate } from './importConstants';
import { pastedCells } from './ImportPasteItems';
import { withImportGate } from './ImportGate';

type Rate = (typeof IMPORT_HS_RATES)[number];
type HsRow = { id?: number | null; key: string; code: string; description: string; effective_from: string; dirty?: boolean } & Record<Rate, string>;

/** A pasted date as YYYY-MM-DD: ISO as is, or Excel's DD/MM/YYYY; anything else is left blank. */
const isoDay = (v: any) => {
  const text = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const m = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};

const str = (v: any) => (v === null || v === undefined ? '' : String(v));
const blank = (): HsRow => ({
  id: null,
  key: `h${Date.now()}${Math.random().toString(36).slice(2, 7)}`,
  code: '',
  description: '',
  cd: '',
  rd: '',
  sd: '',
  vat: '',
  ait: '',
  at: '',
  effective_from: '',
  dirty: true,
});

/**
 * HS Codes: the customs rates per HS code (CD, RD, SD, VAT, AIT, AT, each a
 * percent) that the duty estimate reads. Anyone with Import may look; only
 * Import Setup may change. Save writes the changed rows and never deletes.
 */
const ImportHsCodes = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  const canEdit = hasPermission(permissions, 'import.setup');

  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<HsRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const fail = (message: any) => message && toast.error(String(message));

  const run = () => {
    setLoading(true);
    dispatch(getHsCodes({ search }))
      .unwrap()
      .then((data: any) =>
        setRows(
          (Array.isArray(data) ? data : []).map((r: any) => ({
            id: r.id,
            key: `h${r.id}`,
            code: str(r.code),
            description: str(r.description),
            cd: str(r.cd),
            rd: str(r.rd),
            sd: str(r.sd),
            vat: str(r.vat),
            ait: str(r.ait),
            at: str(r.at),
            effective_from: str(r.effective_from).slice(0, 10),
          })),
        ),
      )
      .catch(fail)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patch = (key: string, field: keyof HsRow, value: string) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, [field]: value, dirty: true } : r)));

  const dirty = rows.filter((r) => r.dirty);

  const save = () => {
    const bad = dirty.find((r) => !r.code.trim());
    if (bad) {
      toast.error(t('importFile.hsCodeRequired'));
      return;
    }
    setBusy('save');
    dispatch(
      saveHsCodes({
        rows: dirty.map((r) => ({
          ...(r.id ? { id: r.id } : {}),
          code: r.code.trim(),
          description: r.description,
          ...Object.fromEntries(IMPORT_HS_RATES.map((k) => [k, r[k] === '' ? 0 : r[k]])),
          effective_from: r.effective_from || null,
        })),
      }),
    )
      .unwrap()
      .then((res: any) => {
        toast.success(t('importFile.hsSaved', { count: Number(res?.saved) || dirty.length }));
        run();
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  const remove = async (row: HsRow) => {
    if (!row.id) {
      setRows((list) => list.filter((r) => r.key !== row.key));
      return;
    }
    if (!(await confirmDialog(t('importFile.hsConfirmDelete', { code: row.code })))) return;
    setBusy(`x${row.id}`);
    dispatch(destroyHsCode(row.id))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.hsDeleted'));
        setRows((list) => list.filter((r) => r.key !== row.key));
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  // Paste: code, description, CD, RD, SD, VAT, AIT, AT, effective from. A code
  // already on screen is updated in place; the rest are added. Nothing is
  // written until Save.
  const applyPaste = () => {
    const cells = pastedCells(pasteText).filter((c) => c[0] && Number.isFinite(Number(c[2] || 0)));
    if (!cells.length) {
      toast.info(t('importFile.pasteEmpty'));
      return;
    }
    setRows((list) => {
      const next = [...list];
      cells.forEach(([code, description = '', ...rest]) => {
        const rates = Object.fromEntries(IMPORT_HS_RATES.map((k, i) => [k, String(rest[i] ?? '').replace('%', '')])) as Record<Rate, string>;
        const effective_from = isoDay(rest[6]);
        const at = next.findIndex((r) => r.code.trim().toLowerCase() === code.trim().toLowerCase());
        if (at >= 0) next[at] = { ...next[at], description: description || next[at].description, ...rates, effective_from: effective_from || next[at].effective_from, dirty: true };
        else next.push({ ...blank(), code, description, ...rates, effective_from });
      });
      return next;
    });
    toast.success(t('importFile.hsPasted', { count: cells.length }));
    setPasting(false);
    setPasteText('');
  };

  const th = 'px-2 py-2 font-medium whitespace-nowrap';
  const td = 'px-2 py-1.5 align-top text-[rgb(var(--c-text))]';

  const cell = (row: HsRow, field: keyof HsRow, width: string, type = 'text') => (
    <div className={width}>
      <InputElement
        id={`${String(field)}-${row.key}`}
        name={String(field)}
        type={type}
        step={type === 'number' ? 'any' : undefined}
        placeholder=""
        value={str(row[field])}
        disabled={!canEdit}
        onChange={(e) => patch(row.key, field, e.target.value)}
        className="w-full"
      />
    </div>
  );

  return (
    <div className="pb-6">
      <HelmetTitle title={t('importFile.hsTitle')} />

      {/* On a phone the four buttons sit two by two across the full width. */}
      <div className="mb-3 flex flex-wrap items-end gap-2 max-sm:[&>button]:basis-[calc(50%-0.25rem)] max-sm:[&>button]:px-2">
        <div className="w-full md:w-60">
          <InputElement
            id="hsSearch"
            name="search"
            label={t('importFile.search')}
            placeholder={t('importFile.hsSearchHint')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            className="w-full"
          />
        </div>
        <ButtonLoading onClick={run} buttonLoading={loading} label={t('importFile.searchButton')} className="whitespace-nowrap text-center mr-0" icon={<FiSearch className="text-lg" />} />
        {canEdit && (
          <>
            <ButtonLoading
              onClick={() => setRows((list) => [blank(), ...list])}
              buttonLoading={false}
              label={t('importFile.hsAdd')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiPlus className="text-lg" />}
            />
            <ButtonLoading
              onClick={() => setPasting(true)}
              buttonLoading={false}
              disabled={pasting}
              label={t('importFile.pasteFromExcel')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiClipboard className="text-lg" />}
            />
            <ButtonLoading
              onClick={save}
              buttonLoading={busy === 'save'}
              disabled={!dirty.length || !!busy}
              label={t('importFile.hsSave', { count: dirty.length })}
              variant="primary"
              className="whitespace-nowrap text-center mr-0"
              icon={<FiSave className="text-lg" />}
            />
          </>
        )}
      </div>

      {pasting && canEdit && (
        <section className="mb-3 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.pasteTitle')}</h3>
            <button type="button" onClick={() => setPasting(false)} className={`${ICON_BUTTON_QUIET} rounded`} aria-label={t('importFile.close')} title={t('importFile.close')}>
              <FiX />
            </button>
          </div>
          <p className="mb-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.hsPasteHint')}</p>
          <Textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} className={`${FIELD_TEXTAREA} h-32 w-full p-3 text-sm`} />
          <div className="mt-2">
            <ButtonLoading
              onClick={applyPaste}
              buttonLoading={false}
              disabled={!pasteText.trim()}
              label={t('importFile.hsPasteApply')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiPlus className="text-lg" />}
            />
          </div>
        </section>
      )}

      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.hsCode')}</th>
              <th className={th}>{t('importFile.description')}</th>
              {IMPORT_HS_RATES.map((k) => (
                <th key={k} className={th}>
                  {t(`importFile.hsRates.${k}`)}
                </th>
              ))}
              <th className={th}>{t('importFile.effectiveFrom')}</th>
              {canEdit && <th className={th} />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className={`border-t border-[rgb(var(--c-border))] ${row.dirty ? 'bg-[rgb(var(--c-warning)/0.08)]' : 'bg-[rgb(var(--c-table-body))]'}`}>
                <td className={td}>{cell(row, 'code', 'w-32')}</td>
                <td className={td}>{cell(row, 'description', 'min-w-[14rem]')}</td>
                {IMPORT_HS_RATES.map((k) => (
                  <td key={k} className={td}>
                    {cell(row, k, 'w-20', 'number')}
                  </td>
                ))}
                <td className={td}>
                  {/* The app's picker, so the date reads dd/mm/yyyy; it still saves Y-m-d. */}
                  <div className="w-40">
                    <InputDatePicker
                      id={`effective_from-${row.key}`}
                      name="effective_from"
                      selectedDate={dateFromIso(row.effective_from)}
                      setSelectedDate={(d) => patch(row.key, 'effective_from', isoFromDate(d))}
                      setCurrentDate={() => undefined}
                      disabled={!canEdit}
                      isClearable={canEdit}
                      className="w-full"
                    />
                  </div>
                </td>
                {canEdit && (
                  <td className={`${td} py-3`}>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => remove(row)}
                      className={iconButtonQuiet('danger', 'rounded')}
                      aria-label={t('importFile.removeRow')}
                      title={t('importFile.removeRow')}
                    >
                      <FiTrash2 />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={10} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('importFile.loading') : t('importFile.hsNone')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.hsHint')}</p>
    </div>
  );
};

export default withImportGate(ImportHsCodes);
