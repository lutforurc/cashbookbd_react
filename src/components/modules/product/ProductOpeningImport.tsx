import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiCheck, FiDownload, FiEdit2, FiRefreshCcw, FiSearch, FiTrash2, FiUpload } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { Input, Textarea } from '../../utils/fields/FormControls';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import {
  API_PRODUCT_OPENING_IMPORT_CHECK_URL,
  API_PRODUCT_OPENING_IMPORT_ROW_URL,
} from '../../services/apiRoutes';
import { getCategoryDdl } from '../category/categorySlice';
import { isBranchSettingOn } from '../../utils/userFeatureSettings';
import { FIELD_TEXTAREA, FIELD_TRANSPARENT, fieldClass } from '../../../theme/fieldStyles';
import {
  PRODUCT_OPENING_COL_WIDTHS,
  PRODUCT_OPENING_HEADINGS,
  PRODUCT_OPENING_SHEET,
} from './productOpeningTemplate';

/**
 * Opening stock from an Excel sheet.
 *
 * The sheet is loaded into a grid where any cell can be corrected. Check asks
 * the server what every row comes to -- a new product, an existing one whose
 * prices change, or a refusal -- and Ok saves the rows one call at a time, so
 * a long sheet never meets the request time limit and a refused row stays on
 * screen, red, to be fixed and sent again.
 *
 * The server does the matching and the saving (ItemController::
 * resolveOpeningImportRow): each product gets its own opening voucher, the
 * same kind the product list raises, so any one of them can be corrected or
 * deleted there afterwards.
 */

/**
 * The sheet's headings, in the owner's order. sl_no is the owner's own count and is not saved.
 *
 * ⚠️ OWNED BY productOpeningTemplate SO THE TEMPLATE AND THE PRODUCT LIST'S
 * EXPORT CANNOT DRIFT. This screen hands the headings out; the list fills the
 * same headings with the catalogue.
 */
const SHEET_HEADINGS = PRODUCT_OPENING_HEADINGS;

type Field =
  | 'brand_name'
  | 'group'
  | 'category'
  | 'code'
  | 'product_name'
  | 'name_local'
  | 'unit'
  | 'purchase_price'
  | 'sales_price'
  | 'stock';

const FIELDS: { key: Field; header: string; className: string; numeric?: boolean }[] = [
  { key: 'brand_name', header: 'uiLabel.Brand', className: 'min-w-24' },
  { key: 'group', header: 'uiLabel.Group', className: 'min-w-24' },
  { key: 'category', header: 'uiLabel.Category', className: 'min-w-24' },
  { key: 'code', header: 'uiLabel.Code', className: 'min-w-24' },
  { key: 'product_name', header: 'uiLabel.Product Name', className: 'min-w-56' },
  { key: 'name_local', header: 'stockUi.productImport.colNameLocal', className: 'min-w-56' },
  { key: 'unit', header: 'uiLabel.Unit', className: 'min-w-16' },
  { key: 'purchase_price', header: 'uiLabel.P. Price', className: 'min-w-20 text-right', numeric: true },
  { key: 'sales_price', header: 'uiLabel.Sales Price', className: 'min-w-20 text-right', numeric: true },
  { key: 'stock', header: 'stockUi.productImport.colStock', className: 'min-w-16 text-right', numeric: true },
];

/**
 * Every heading a sheet may carry for a column, compared with case, spaces,
 * underscores and full stops taken out -- so "brand_name", "Brand Name" and
 * "BRAND NAME" are one heading, and the older "P. Price" still finds its way.
 */
const HEADING_ALIASES: Record<Field, string[]> = {
  brand_name: ['brandname', 'brand'],
  group: ['group', 'groupname', 'productgroup'],
  category: ['category', 'categoryname'],
  code: ['code', 'productcode', 'itemcode'],
  product_name: ['productname', 'name', 'product', 'itemname'],
  // The Bangla (local-language) name. Both the database's own `name_local` and
  // a `product_name_local` heading are accepted, so a sheet exported from an
  // older or newer Product List opens either way.
  name_local: ['namelocal', 'productnamelocal', 'productnamebangla', 'localname'],
  unit: ['unit', 'unitname'],
  purchase_price: ['purchaseprice', 'pprice', 'purchase', 'purchaserate'],
  sales_price: ['salesprice', 'saleprice', 'sprice', 'sales', 'salesrate'],
  stock: ['stock', 'qty', 'quantity', 'openingstock'],
};

const headingKey = (value: any) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

type SheetRow = Record<Field, string>;

interface CheckResult {
  status: 'new' | 'existing' | 'error';
  errors: string[];
  notes: string[];
  creates: string[];
  product_name: string | null;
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

  if (columnOf('product_name') < 0) return null;

  return lines
    .slice(1)
    .map((line, at) =>
      FIELDS.reduce((row, { key, numeric }) => {
        const column = columnOf(key);
        const cell = numeric ? line[column] : shownLines[at + 1][column];
        row[key] = column < 0 ? '' : String(cell ?? '').trim();
        return row;
      }, {} as SheetRow),
    )
    .filter((row) => Object.values(row).some((value) => value !== ''));
};

const toNumber = (value: string) => Number(String(value ?? '').replace(/,/g, '')) || 0;

const ProductOpeningImport = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch();
  const settings = useSelector((state: any) => state.settings);
  const category = useSelector((state: any) => state.category);
  const [rows, setRows] = useState<GridRow[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [productType, setProductType] = useState('');
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  // Set by any edit after a Check. Ok waits for a fresh one: an edit to one row
  // can change another's verdict (two rows that shared a code no longer do).
  const [stale, setStale] = useState(false);

  // The same branch switch the product list and Add Product read before they
  // offer an opening; the server refuses without it too.
  const openingOn = isBranchSettingOn(settings, 'is_opening');
  const productTypes = category?.ddlData?.data?.product_type;

  useEffect(() => {
    dispatch(getCategoryDdl());
  }, []);

  // Stock bought to sell is Inventory. The list comes sorted by name, so taking
  // its first entry, as Add Product does, would make every product an Asset.
  useEffect(() => {
    if (productType || !Array.isArray(productTypes) || productTypes.length === 0) return;
    const inventory = productTypes.find((type: any) => String(type?.name).toLowerCase() === 'inventory');
    setProductType(String((inventory ?? productTypes[0]).id));
  }, [productTypes, productType]);

  const loadRows = (parsed: SheetRow[] | null) => {
    if (parsed === null) {
      toast.error(t('stockUi.productImport.headingRowRequired', { headings: SHEET_HEADINGS.join(', ') }));
      return;
    }
    if (parsed.length === 0) {
      toast.info(t('stockUi.productImport.noRows'));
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
      toast.error(t('stockUi.productImport.fileReadFailed'));
    }
  };

  // raw keeps pasted text as text, so a code like 00123 keeps its noughts.
  const handlePaste = () => {
    if (!pasteText.trim()) {
      toast.info(t('stockUi.productImport.pasteFirst'));
      return;
    }
    loadRows(rowsFromWorkbook(XLSX.read(pasteText, { type: 'string', raw: true })));
  };

  const downloadFormat = () => {
    const worksheet = XLSX.utils.aoa_to_sheet([SHEET_HEADINGS]);
    worksheet['!cols'] = PRODUCT_OPENING_COL_WIDTHS.map((wch) => ({ wch }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, PRODUCT_OPENING_SHEET);
    XLSX.writeFile(workbook, 'product-opening-import-format.xlsx');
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
      // number in the grid's # column and a code already saved above counts
      // as a repeat.
      const res = await httpService.post(API_PRODUCT_OPENING_IMPORT_CHECK_URL, {
        rows: rows.map((row) => row.data),
      });
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('stockUi.productImport.checkFailed'));
        return;
      }

      const results: CheckResult[] = body?.data?.data ?? [];
      setRows((prev) =>
        prev.map((row, index) =>
          row.saved ? row : { ...row, check: results[index], saveError: undefined },
        ),
      );
      setStale(false);

      const bad = results.filter((result, index) => !rows[index]?.saved && result?.status === 'error').length;
      if (bad) {
        toast.warn(t('stockUi.productImport.rowsNeedFixing', { n: bad }));
      } else {
        toast.success(t('stockUi.productImport.allReady'));
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.productImport.checkFailed'));
    } finally {
      setChecking(false);
    }
  };

  const runSave = async () => {
    const queue = rows.filter((row) => !row.saved);
    let failed = 0;

    setSaving({ done: 0, total: queue.length });

    for (const [index, row] of queue.entries()) {
      let outcome: Partial<GridRow>;

      try {
        const res = await httpService.post(API_PRODUCT_OPENING_IMPORT_ROW_URL, {
          row: row.data,
          product_type: productType,
        });
        const body = res?.data;

        outcome = body?.success
          ? { saved: true, voucherNo: body?.data?.data?.opening_vr_no ?? null, saveError: undefined }
          : { saveError: body?.message || t('stockUi.productImport.rowSaveFailed') };
      } catch (error: any) {
        outcome = { saveError: error?.response?.data?.message || t('stockUi.productImport.rowSaveFailed') };
      }

      if (outcome.saveError) failed += 1;
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...outcome } : item)));
      setSaving({ done: index + 1, total: queue.length });
    }

    setSaving(null);

    if (failed) {
      toast.error(t('stockUi.productImport.rowsNotSaved', { n: failed }));
    } else {
      toast.success(t('stockUi.productImport.productsSaved', { n: queue.length }));
    }
  };

  const pending = rows.filter((row) => !row.saved);
  const canCheck = openingOn && pending.length > 0 && !checking && !saving;
  const canSave =
    canCheck &&
    !stale &&
    productType !== '' &&
    pending.every((row) => row.check && row.check.status !== 'error');

  const count = (status: CheckResult['status']) =>
    pending.filter((row) => row.check?.status === status).length;
  const openingValue = rows.reduce(
    (sum, row) => sum + toNumber(row.data.stock) * toNumber(row.data.purchase_price),
    0,
  );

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
      return <span className="text-gray-500">{stale ? t('stockUi.productImport.changedPressCheck') : t('stockUi.productImport.notChecked')}</span>;
    }
    if (row.check.status === 'error') {
      return <span className="text-red-500">{row.check.errors.join(' ')}</span>;
    }

    return (
      <div>
        <span className={row.check.status === 'new' ? 'text-blue-600 dark:text-blue-400' : 'text-green-600'}>
          {row.check.status === 'new'
            ? t('stockUi.productImport.newProduct')
            : t('stockUi.productImport.existingProduct', { name: row.check.product_name ?? '' })}
        </span>
        {row.check.creates.length > 0 && (
          <div className="text-xs text-gray-600 dark:text-gray-300">
            {t('stockUi.productImport.willCreate', { list: row.check.creates.join(', ') })}
          </div>
        )}
        {row.check.notes.map((note) => (
          <div key={note} className="text-xs text-amber-600">
            {note}
          </div>
        ))}
      </div>
    );
  };

  return (
    <>
      <HelmetTitle title={t('uiLabel.Product Opening Import')} />

      {!openingOn && (
        <div className="mb-3 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-transparent dark:text-amber-300">
          {t('openingOff.stock')}
        </div>
      )}

      <div className="rounded-sm p-4 shadow-default">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div className="w-56">
            <DropdownCommon
              id="product_type"
              name="product_type"
              label={t('stockUi.productImport.productTypeForNew')}
              data={Array.isArray(productTypes) ? productTypes : []}
              value={productType}
              onChange={(event) => setProductType(event.target.value)}
            />
          </div>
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
              label={showPaste ? t('stockUi.productImport.hidePasteBox') : t('uiLabel.Paste Rows')}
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
              placeholder={`${t('stockUi.productImport.pastePlaceholder')}\n${SHEET_HEADINGS.join('\t')}`}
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
            <span className="text-blue-600 dark:text-blue-400">{t('stockUi.productImport.countNew')}: {count('new')}</span>
            <span className="text-green-600">{t('stockUi.productImport.countExisting')}: {count('existing')}</span>
            <span className="text-red-500">{t('stockUi.productImport.countToFix')}: {count('error')}</span>
            <span>{t('stockUi.productImport.openingValue')}: {thousandSeparator(openingValue) || '0'}</span>
          </div>
        )}

        <div className="overflow-x-auto rounded border border-[rgb(var(--c-border))]">
          <table className="w-full min-w-300 text-left text-sm">
            <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-[rgb(var(--c-text))]">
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
                    {t('stockUi.productImport.emptyHint', { headings: SHEET_HEADINGS.join(', ') })}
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
                          title={t('stockUi.productImport.removeRow')}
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
              {t('stockUi.productImport.savingProgress', { done: saving.done, total: saving.total })}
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
            label={saving ? t('uiLabel.Saving...') : t('stockUi.productImport.ok')}
            className="px-6 py-2"
            icon={<FiCheck />}
          />
        </div>
      </div>
    </>
  );
};

export default ProductOpeningImport;
