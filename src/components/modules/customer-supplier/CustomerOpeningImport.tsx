import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiCheck, FiDownload, FiEdit2, FiRefreshCcw, FiSearch, FiTrash2, FiUpload } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { Input, Textarea } from '../../utils/fields/FormControls';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import {
  API_CUSTOMER_OPENING_IMPORT_CHECK_URL,
  API_CUSTOMER_OPENING_IMPORT_SAVE_URL,
} from '../../services/apiRoutes';
import { isBranchSettingOn } from '../../utils/userFeatureSettings';

// A party's opening may be negative; the server allows it on `rows.*.opening`
// only and still refuses a negative in any other column (RejectNegativeNumbers).
const SIGNED_OPENING = { allowNegativeValues: true } as const;
import { FIELD_TEXTAREA, FIELD_TRANSPARENT, fieldClass } from '../../../theme/fieldStyles';

/**
 * Customer opening balances from an Excel sheet.
 *
 * The same two-step shape as the product opening import next door: Check asks
 * the server what every row comes to -- a customer the books already have, a
 * new one to be made, or a refusal -- and Ok saves the rows one call at a time,
 * so a long sheet never meets the request time limit and a refused row stays on
 * screen, red, to be fixed and sent again.
 *
 * The server does the matching and the saving (PartyController::
 * resolvePartyOpeningImportRow): each opening goes through the same service the
 * customer list and Add Customer call, so it raises the same journal voucher
 * and can be corrected or deleted from the list afterwards.
 */

/** The sheet's headings, in the owner's order. sl_no is the owner's own count and is not saved. */
const SHEET_HEADINGS = [
  'sl_no',
  'name',
  'name_local',
  'type',
  'mobile',
  'customer_number',
  'address',
  'ledger_page',
  'opening',
];

type Field =
  | 'name'
  | 'name_local'
  | 'type'
  | 'mobile'
  | 'customer_number'
  | 'address'
  | 'ledger_page'
  | 'opening';

// `header` is an i18n key, translated where the heading is drawn.
const FIELDS: { key: Field; header: string; className: string; numeric?: boolean }[] = [
  { key: 'name', header: 'uiLabel.Name', className: 'min-w-56' },
  { key: 'name_local', header: 'stockUi.customer.nameBangla', className: 'min-w-56' },
  { key: 'type', header: 'uiLabel.Type', className: 'min-w-28' },
  { key: 'mobile', header: 'uiLabel.Mobile', className: 'min-w-28' },
  { key: 'customer_number', header: 'stockUi.customer.customerNo', className: 'min-w-28' },
  { key: 'address', header: 'uiLabel.Address', className: 'min-w-56' },
  // Wide enough for the shape the owner's book writes them in, "Page # 01,
  // Ledger # 12" -- a narrower box hides most of it behind the cursor.
  { key: 'ledger_page', header: 'uiLabel.Ledger Page', className: 'min-w-44' },
  { key: 'opening', header: 'uiLabel.Opening', className: 'min-w-24 text-right', numeric: true },
];

/**
 * Every heading a sheet may carry for a column, compared with case, spaces,
 * underscores and full stops taken out -- so "customer_number", "Customer No."
 * and "CUSTOMER NO" are one heading.
 */
const HEADING_ALIASES: Record<Field, string[]> = {
  name: ['name', 'customername', 'partyname', 'customer', 'party'],
  // The Unicode Bangla (local-language) name. Both `name_local` and a
  // `name_bangla` heading are accepted, so an older or newer sheet opens.
  name_local: ['namelocal', 'namebangla', 'localname'],
  type: ['type', 'partytype', 'customertype'],
  mobile: ['mobile', 'mobilenumber', 'phone', 'contactnumber', 'contactno', 'cell'],
  customer_number: ['customernumber', 'customerno', 'idfrcode', 'code', 'accountcode', 'ledgercode'],
  address: ['address', 'manualaddress', 'location'],
  ledger_page: ['ledgerpage', 'ledgerpageno', 'ledgerpagenumber', 'ledger', 'page'],
  opening: ['opening', 'openingbalance', 'balance', 'due', 'previousdue'],
};

const headingKey = (value: any) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

type SheetRow = Record<Field, string>;

interface CheckResult {
  status: 'new' | 'existing' | 'error';
  errors: string[];
  warnings?: { message: string; blocking: boolean }[];
  notes: string[];
  creates: string[];
  party_name: string | null;
}

interface GridRow {
  id: number;
  data: SheetRow;
  /** What Check said. Cleared by any edit to the row. */
  check?: CheckResult;
  saved?: boolean;
  voucherNo?: string | null;
  saveError?: string;
}

/**
 * The rows of a workbook's first sheet, matched to the columns by their
 * headings rather than their places. null when the first row is not a
 * heading row at all.
 */
const rowsFromWorkbook = (workbook: XLSX.WorkBook): SheetRow[] | null => {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  // Text columns take what the cell shows, so a code kept as text or under a
  // 00000 format keeps its noughts; number columns take the stored value, so a
  // display format never rounds an amount. Same options, so rows line up.
  const values = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
  const shown = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '', raw: false });
  const keep = values
    .map((_, index) => index)
    .filter((index) => values[index].some((cell) => String(cell ?? '').trim() !== ''));
  const lines = keep.map((index) => values[index]);
  const shownLines = keep.map((index) => shown[index] ?? []);

  if (lines.length === 0) return [];

  const headings = lines[0].map(headingKey);
  const columnOf = (field: Field) =>
    headings.findIndex((heading) => HEADING_ALIASES[field].includes(heading));

  // A name is what a customer is: without that column there is nothing to
  // match a row by and nothing to create one from.
  if (columnOf('name') < 0) return null;

  return lines
    .slice(1)
    .map((line, at) =>
      FIELDS.reduce((row, { key, numeric }) => {
        const column = columnOf(key);
        const cell = numeric ? line[column] : shownLines[at + 1][column];
        row[key] = column < 0 ? '' : String(cell ?? '').trim();
        // A mobile typed as a number loses its leading 0 (01711... arrives as
        // 1711...), which would then match nobody and make a duplicate.
        if (key === 'mobile' && /^1\d{9}$/.test(row[key])) row[key] = `0${row[key]}`;
        return row;
      }, {} as SheetRow),
    )
    .filter((row) => Object.values(row).some((value) => value !== ''));
};

const toNumber = (value: string) => Number(String(value ?? '').replace(/,/g, '')) || 0;

const CustomerOpeningImport = () => {
  const { t } = useTranslation('common');
  const settings = useSelector((state: any) => state.settings);
  const [rows, setRows] = useState<GridRow[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  // Set by any edit after a Check. Ok waits for a fresh one: an edit to one row
  // can change another's verdict (two rows that shared a name no longer do).
  const [stale, setStale] = useState(false);

  // The same branch switch the customer list and Add Customer read before they
  // offer an opening; the server refuses without it too.
  const openingOn = isBranchSettingOn(settings, 'is_opening');

  const loadRows = (parsed: SheetRow[] | null) => {
    if (parsed === null) {
      toast.error(t('stockUi.customer.headingRowRequired', { headings: SHEET_HEADINGS.join(', ') }));
      return;
    }
    if (parsed.length === 0) {
      toast.info(t('stockUi.customer.sheetNoRows'));
      return;
    }

    setRows(parsed.map((data, index) => ({ id: Date.now() + index, data })));
    setStale(false);
    setShowPaste(false);
    setPasteText('');
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      loadRows(rowsFromWorkbook(XLSX.read(await file.arrayBuffer(), { type: 'array' })));
    } catch {
      toast.error(t('stockUi.customer.fileUnreadable'));
    }
  };

  // raw keeps pasted text as text, so a customer number like 00123 keeps its noughts.
  const handlePaste = () => {
    if (!pasteText.trim()) {
      toast.info(t('stockUi.customer.pasteFirst'));
      return;
    }
    loadRows(rowsFromWorkbook(XLSX.read(pasteText, { type: 'string', raw: true })));
  };

  const downloadFormat = () => {
    const worksheet = XLSX.utils.aoa_to_sheet([
      SHEET_HEADINGS,
      // One row the owner can read over before typing their own: the name and
      // mobile are what a customer is matched by, the Bangla name is optional,
      // the last column is the figure, and the page is the one the paper ledger
      // has them on — written the way the owner's book writes it.
      ['1', 'Rahim Traders', 'রহিম ট্রেডার্স', 'Customer', '01711223344', 'C-001', 'Mirpur, Dhaka', 'Page # 01, Ledger # 12', '15000'],
    ]);
    worksheet['!cols'] = [8, 32, 32, 22, 18, 18, 32, 24, 14].map((wch) => ({ wch }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Customer Opening');
    XLSX.writeFile(workbook, 'customer-opening-import-format.xlsx');
  };

  const editCell = (id: number, key: Field, value: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? { ...row, data: { ...row.data, [key]: value }, check: undefined, saveError: undefined }
          : row,
      ),
    );
    setStale(true);
  };

  const removeRow = (id: number) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
    setStale(true);
  };

  const runCheck = async () => {
    if (!rows.some((row) => !row.saved)) return;

    setChecking(true);

    try {
      // Every row goes, saved ones too, so a row number in a message is the
      // number in the grid's # column and a name already saved above counts
      // as a repeat.
      const res = await httpService.post(
        API_CUSTOMER_OPENING_IMPORT_CHECK_URL,
        { rows: rows.map((row) => row.data) },
        SIGNED_OPENING,
      );
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('stockUi.customer.checkFailed'));
        return;
      }

      const results: CheckResult[] = body?.data?.data ?? [];
      setRows((prev) =>
        prev.map((row, index) =>
          row.saved ? row : { ...row, check: results[index], saveError: undefined },
        ),
      );
      setStale(false);

      // Toast/result rendering is isolated from the request above. A toast API
      // problem here must never be reported as "the sheet could not be checked"
      // — the sheet was already checked and the row results are already stored.
      try {
        const blocking: { row: number; result: CheckResult }[] = [];
        const warnedRows: { row: number; result: CheckResult }[] = [];

        results.forEach((result, index) => {
          if (rows[index]?.saved) return;

          if (result?.status === 'error') {
            blocking.push({ row: index + 1, result });
          } else if (result?.warnings?.some((warning) => !warning.blocking)) {
            warnedRows.push({ row: index + 1, result });
          }
        });

        if (blocking.length) {
          const firstConflict = blocking[0].result.errors?.[0] ?? t('stockUi.customer.conflictingRow');
          toast.error(
            t('stockUi.customer.importBlocked', {
              count: blocking.length,
              rows: blocking.map(({ row }) => row).join(', '),
              reason: firstConflict,
            }),
          );
        } else if (warnedRows.length) {
          toast.warning(
            t('stockUi.customer.checkedWithWarnings', { count: warnedRows.length }),
          );
        } else {
          toast.success(t('stockUi.customer.checkedOk'));
        }
      } catch (notificationError) {
        console.error('Customer opening import check toast failed', notificationError);
      }
    } catch (error: any) {
      console.error('Customer opening import check request failed', error);
      toast.error(error?.response?.data?.message || t('stockUi.customer.checkFailed'));
    } finally {
      setChecking(false);
    }
  };

  const runSave = async () => {
    const queue = rows.filter((row) => !row.saved);

    setSaving({ done: 0, total: queue.length });

    try {
      const res = await httpService.post(
        API_CUSTOMER_OPENING_IMPORT_SAVE_URL,
        { rows: queue.map((row) => row.data) },
        SIGNED_OPENING,
      );
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('stockUi.customer.importSaveFailed'));
        setSaving(null);
        return;
      }

      const saved: any[] = body?.data?.data ?? [];
      setRows((prev) =>
        prev.map((item) => {
          const queuedIndex = queue.findIndex((row) => row.id === item.id);
          if (queuedIndex < 0 || item.saved) return item;
          const outcome = saved[queuedIndex];
          return {
            ...item,
            saved: true,
            voucherNo: outcome?.opening_vr_no ?? null,
            saveError: undefined,
          };
        }),
      );
      setSaving(null);
      toast.success(t('stockUi.customer.importSaved', { count: queue.length }));
    } catch (error: any) {
      setSaving(null);
      toast.error(error?.response?.data?.message || t('stockUi.customer.importSaveFailed'));
    }
  };

  const pending = rows.filter((row) => !row.saved);
  const canCheck = openingOn && pending.length > 0 && !checking && !saving;
  const canSave = canCheck && !stale && pending.every((row) => row.check && row.check.status !== 'error');

  const count = (status: CheckResult['status']) =>
    pending.filter((row) => row.check?.status === status).length;
  const openingValue = rows.reduce((sum, row) => sum + toNumber(row.data.opening), 0);

  const renderWarnings = (warnings?: { message: string; blocking: boolean }[]) =>
    (warnings ?? []).map((warning) => (
      <div key={warning.message} className={`text-xs ${warning.blocking ? 'text-red-500' : 'text-amber-600'}`}>
        {warning.message}
      </div>
    ));

  const statusCell = (row: GridRow) => {
    if (row.saved) {
      return (
        <span className="text-green-600">
          {t('uiLabel.Saved')}{row.voucherNo ? ` · ${row.voucherNo}` : ''}
        </span>
      );
    }
    if (row.saveError) {
      return <span className="text-red-500">{row.saveError}</span>;
    }
    if (!row.check) {
      return <span className="text-gray-500">{stale ? t('stockUi.customer.changedPressCheck') : t('stockUi.customer.notChecked')}</span>;
    }
    if (row.check.status === 'error') {
      return (
        <div>
          {row.check.errors.map((error) => (
            <div key={error} className="text-red-500">{error}</div>
          ))}
          {renderWarnings(row.check.warnings)}
        </div>
      );
    }

    return (
      <div>
        <span className={row.check.status === 'new' ? 'text-blue-600 dark:text-blue-400' : 'text-green-600'}>
          {row.check.status === 'new'
            ? t('stockUi.customer.newCustomer')
            : t('stockUi.customer.existingOpeningChanges', { name: row.check.party_name ?? '' })}
        </span>
        {row.check.creates.length > 0 && (
          <div className="text-xs text-gray-600 dark:text-gray-300">
            {t('stockUi.customer.willCreate', { list: row.check.creates.join(', ') })}
          </div>
        )}
        {row.check.notes.map((note) => {
          // "Its opening is replaced: 21900 becomes 121900." -- old figure and new figure in their own colours.
          const replaced = note.match(/^(.*?: )(.*) becomes (.*)\.$/);
          return (
            <div key={note} className="text-xs text-amber-600">
              {replaced ? (
                <>
                  {replaced[1]}
                  <span className="font-semibold text-red-500">{replaced[2]}</span> becomes{' '}
                  <span className="font-semibold text-green-600">{replaced[3]}</span>.
                </>
              ) : (
                note
              )}
            </div>
          );
        })}
        {renderWarnings(row.check.warnings)}
      </div>
    );
  };

  return (
    <>
      <HelmetTitle title={t('uiLabel.Customer Opening Import')} />

      {!openingOn && (
        <div className="mb-3 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-transparent dark:text-amber-300">
          {t('openingOff.customers')}
        </div>
      )}

      <div className="rounded-sm p-4 shadow-default">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <p className="max-w-2xl text-sm text-gray-600 dark:text-gray-300">
            {t('stockUi.customer.importHelp')}
          </p>
          <div className="flex flex-wrap items-center gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center max-sm:[&>:first-child]:basis-full">
            <ButtonLoading
              onClick={downloadFormat}
              buttonLoading={false}
              label={t('uiLabel.Download Format')}
              className="px-4 py-2"
              icon={<FiDownload />}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded bg-primary px-3 py-2 text-sm font-medium text-white">
              <FiUpload />
              {t('uiLabel.Upload')}
              <Input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFile} />
            </label>
            <ButtonLoading
              onClick={() => setShowPaste((open) => !open)}
              buttonLoading={false}
              label={showPaste ? t('uiLabel.Hide Paste Box') : t('uiLabel.Paste Rows')}
              className="px-4 py-2"
              icon={<FiEdit2 />}
            />
          </div>
        </div>

        {showPaste && (
          <div className="mb-3">
            <Textarea
              value={pasteText}
              onChange={(event) => setPasteText(event.target.value)}
              placeholder={`${t('stockUi.customer.pastePlaceholder')}\n${SHEET_HEADINGS.join('\t')}`}
              className={`${FIELD_TEXTAREA} h-40 w-full p-3 text-sm`}
            />
            <div className="mt-2 flex justify-end">
              <ButtonLoading
                onClick={handlePaste}
                buttonLoading={false}
                label={t('uiLabel.Load Rows')}
                className="px-4 py-2"
                icon={<FiCheck />}
              />
            </div>
          </div>
        )}

        {rows.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm dark:text-[rgb(var(--c-text))]">
            <span>{t('uiLabel.Rows')}: {rows.length}</span>
            <span>{t('uiLabel.Saved')}: {rows.length - pending.length}</span>
            <span className="text-blue-600 dark:text-blue-400">{t('uiLabel.New')}: {count('new')}</span>
            <span className="text-green-600">{t('stockUi.customer.existing')}: {count('existing')}</span>
            <span className="text-red-500">{t('stockUi.customer.toFix')}: {count('error')}</span>
            <span>{t('stockUi.customer.openingTotal')}: {thousandSeparator(openingValue) || '0'}</span>
          </div>
        )}

        <div className="overflow-x-auto rounded border border-[rgb(var(--c-border))]">
          <table className="w-full min-w-300 text-left text-sm">
            <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-700 dark:text-gray-200">
              <tr>
                <th className="px-2 py-2 text-center">#</th>
                {FIELDS.map((field) => (
                  <th key={field.key} className={`px-2 py-2 ${field.numeric ? 'text-right' : ''}`}>
                    {t(field.header)}
                  </th>
                ))}
                <th className="min-w-64 px-2 py-2">{t('uiLabel.Status')}</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke dark:divide-strokedark">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={FIELDS.length + 3} className="px-3 py-4 text-center text-gray-500 dark:text-gray-400">
                    {t('stockUi.customer.emptyHint', { headings: SHEET_HEADINGS.join(', ') })}
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={row.id}
                    className={`align-top dark:text-[rgb(var(--c-text))] ${
                      row.saved ? 'bg-green-50 dark:bg-green-900/10' : ''
                    }`}
                  >
                    <td className="px-2 py-1 text-center">{index + 1}</td>
                    {FIELDS.map((field) => (
                      <td key={field.key} className="px-1 py-1">
                        <Input
                          value={row.data[field.key]}
                          // Held while Check runs too: its answers come back by
                          // position, and a row removed meanwhile would shift them.
                          disabled={row.saved || !!saving || checking}
                          inputMode={field.numeric ? 'decimal' : undefined}
                          onChange={(event) => editCell(row.id, field.key, event.target.value)}
                          className={fieldClass('sm', `w-full ${field.className} ${FIELD_TRANSPARENT}`)}
                        />
                      </td>
                    ))}
                    <td className="px-2 py-1 text-sm">{statusCell(row)}</td>
                    <td className="px-1 py-1 text-center">
                      {!row.saved && (
                        <Button
                          type="button"
                          title={t('uiLabel.Remove this row')}
                          disabled={!!saving || checking}
                          onClick={() => removeRow(row.id)}
                          className="text-red-500"
                        >
                          <FiTrash2 />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {saving && (
            <span className="mr-auto text-sm dark:text-[rgb(var(--c-text))]">
              {t('stockUi.customer.savingProgress', { done: saving.done, total: saving.total })}
            </span>
          )}
          <ButtonLoading
            onClick={() => {
              setRows([]);
              setStale(false);
            }}
            buttonLoading={false}
            disabled={!!saving || rows.length === 0}
            label={t('uiLabel.Clear')}
            className="px-4 py-2"
            icon={<FiRefreshCcw />}
          />
          <ButtonLoading
            onClick={runCheck}
            buttonLoading={checking}
            disabled={!canCheck}
            label={checking ? t('uiLabel.Checking...') : t('uiLabel.Check')}
            className="px-4 py-2"
            icon={<FiSearch />}
          />
          <ButtonLoading
            onClick={runSave}
            buttonLoading={!!saving}
            disabled={!canSave}
            label={saving ? t('uiLabel.Saving...') : t('uiLabel.OK')}
            className="px-6 py-2"
            icon={<FiCheck />}
          />
        </div>
      </div>
    </>
  );
};

export default CustomerOpeningImport;
