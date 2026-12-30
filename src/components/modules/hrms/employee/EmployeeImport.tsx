import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiCheck, FiDownload, FiRefreshCcw, FiSearch, FiTrash2, FiUpload } from 'react-icons/fi';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { Input } from '../../../utils/fields/FormControls';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import {
  API_EMPLOYEE_IMPORT_CHECK_URL,
  API_EMPLOYEE_IMPORT_COLUMNS_URL,
  API_EMPLOYEE_IMPORT_ROW_URL,
  API_EMPLOYEE_IMPORT_TEMPLATE_URL,
} from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { FIELD_TRANSPARENT, fieldClass } from '../../../../theme/fieldStyles';
import { RowAction, RowActions, rowActionsWidth } from '../../../utils/fields/RowActions';

/** A template column, as the API names it: the sheet is read by these headings. */
interface Column {
  key: string;
  heading: string;
  required: boolean;
  kind: string;
}

interface RowError {
  code: string;
  field: string;
  value?: string;
  row?: number;
}

interface GridRow {
  id: number;
  data: Record<string, string>;
  /** What Check said. Cleared by any edit to the row. */
  check?: { status: 'ok' | 'error'; errors: RowError[]; notes?: RowError[] };
  saved?: boolean;
  saveError?: string;
}

/** "Name *", " name" and "NAME" are the same heading. */
const headingKey = (value: unknown) =>
  String(value ?? '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Excel's day number → dd/mm/yyyy, the way the form and the server write dates. */
const excelDate = (serial: number) => {
  const date = XLSX.SSF.parse_date_code(serial);
  if (!date || !date.y) return String(serial);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(date.d)}/${two(date.m)}/${date.y}`;
};

/**
 * The first sheet's rows, matched to the columns by heading, not by place.
 * null when the Name heading is missing (not the template's sheet).
 */
const rowsFromWorkbook = (workbook: XLSX.WorkBook, columns: Column[]): Record<string, string>[] | null => {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  // Dates and numbers take the stored value (a date is Excel's day number,
  // read by the server whatever format the cell shows); text takes what the
  // cell shows, so a mobile number kept as text keeps its leading 0.
  const values = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
  const shown = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '', raw: false });
  const keep = values
    .map((_, index) => index)
    .filter((index) => values[index].some((cell) => String(cell ?? '').trim() !== ''));
  if (keep.length === 0) return [];

  const headings = values[keep[0]].map(headingKey);
  const columnOf = (column: Column) => headings.indexOf(headingKey(column.heading));
  if (!columns.some((column) => column.key === 'name' && columnOf(column) >= 0)) return null;

  return keep.slice(1).map((index) =>
    columns.reduce((row, column) => {
      const at = columnOf(column);
      const raw = values[index][at];
      const cell = column.kind === 'date' && typeof raw === 'number'
        ? excelDate(raw)
        : column.kind === 'number' && typeof raw === 'number'
          ? raw
          : shown[index]?.[at];
      row[column.key] = at < 0 ? '' : String(cell ?? '').trim();
      return row;
    }, {} as Record<string, string>),
  );
};

const EmployeeImport = ({ user }: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const branchDdlData = useSelector((state: any) => state.branchDdl);
  const [columns, setColumns] = useState<Column[]>([]);
  const [branchId, setBranchId] = useState<string>(String(user?.branch_id ?? ''));
  const [rows, setRows] = useState<GridRow[]>([]);
  const [downloading, setDownloading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  // Set by any edit after a Check: Save waits for a fresh one.
  const [stale, setStale] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    httpService
      .get(API_EMPLOYEE_IMPORT_COLUMNS_URL)
      .then((res: any) => setColumns(res?.data?.data?.data?.columns ?? []))
      .catch(() => toast.error(t('hrmImport.columnsFailed')));
  }, []);

  useEffect(() => {
    if (user?.branch_id && !branchId) setBranchId(String(user.branch_id));
  }, [user?.branch_id]);

  const branches = branchDdlData?.protectedData?.data ?? [];
  const label = (key: string) => t(`hrmImport.col.${key}`);
  const errorText = (error: RowError) =>
    t(`hrmImport.err.${error.code}`, { field: label(error.field), value: error.value ?? '', row: error.row ?? '' });

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      const res = await httpService.get(API_EMPLOYEE_IMPORT_TEMPLATE_URL, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'employee-import-template.xlsx';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      toast.error(t('hrmImport.templateFailed'));
    } finally {
      setDownloading(false);
    }
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    let parsed: Record<string, string>[] | null;
    try {
      parsed = rowsFromWorkbook(XLSX.read(await file.arrayBuffer(), { type: 'array' }), columns);
    } catch {
      toast.error(t('hrmImport.fileReadFailed'));
      return;
    }
    if (parsed === null) {
      toast.error(t('hrmImport.notTemplate'));
      return;
    }
    const filled = parsed.filter((row) => Object.values(row).some((value) => value !== ''));
    if (filled.length === 0) {
      toast.info(t('hrmImport.noRows'));
      return;
    }
    setRows(filled.map((data, index) => ({ id: Date.now() + index, data })));
    setStale(false);
  };

  const editCell = (id: number, key: string, value: string) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, data: { ...row.data, [key]: value }, check: undefined, saveError: undefined } : row)),
    );
    setStale(true);
  };

  const removeRow = (id: number) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
    setStale(true);
  };

  const runCheck = async () => {
    setChecking(true);
    try {
      // Every row goes, saved ones too, so a repeat of a card saved above is caught.
      const res = await httpService.post(API_EMPLOYEE_IMPORT_CHECK_URL, {
        rows: rows.map((row) => row.data),
        branch_id: branchId,
      });
      const results = res?.data?.data?.data ?? [];
      setRows((prev) => prev.map((row, index) => (row.saved ? row : { ...row, check: results[index], saveError: undefined })));
      setStale(false);
      const bad = results.filter((result: any, index: number) => !rows[index]?.saved && result?.status === 'error').length;
      if (bad) toast.warn(t('hrmImport.rowsNeedFixing', { n: bad }));
      else toast.success(t('hrmImport.allReady'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hrmImport.checkFailed'));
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
        const res = await httpService.post(API_EMPLOYEE_IMPORT_ROW_URL, { row: row.data, branch_id: branchId });
        outcome = res?.data?.success
          ? { saved: true, saveError: undefined }
          : { saveError: res?.data?.message || t('hrmImport.rowSaveFailed') };
      } catch (error: any) {
        const body = error?.response?.data;
        outcome = Array.isArray(body?.errors)
          ? { check: { status: 'error', errors: body.errors } }
          : { saveError: body?.message || t('hrmImport.rowSaveFailed') };
      }
      if (!outcome.saved) failed += 1;
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...outcome } : item)));
      setSaving({ done: index + 1, total: queue.length });
    }

    setSaving(null);
    if (failed) toast.error(t('hrmImport.rowsNotSaved', { n: failed }));
    else toast.success(t('hrmImport.saved', { n: queue.length }));
  };

  const pending = rows.filter((row) => !row.saved);
  const canCheck = pending.length > 0 && !checking && !saving && columns.length > 0;
  const canSave = canCheck && !stale && branchId !== '' && pending.every((row) => row.check?.status === 'ok');
  const toFix = pending.filter((row) => row.check?.status === 'error').length;

  const statusCell = (row: GridRow) => {
    if (row.saved) return <span className="text-green-600">{t('uiLabel.Saved')}</span>;
    if (row.saveError) return <span className="text-red-500">{row.saveError}</span>;
    if (!row.check) {
      return <span className="text-gray-500">{stale ? t('hrmImport.changedPressCheck') : t('hrmImport.notChecked')}</span>;
    }
    if (row.check.status === 'error') {
      return (
        <ul className="list-disc pl-4 text-red-500">
          {row.check.errors.map((error, at) => (
            <li key={at}>{errorText(error)}</li>
          ))}
        </ul>
      );
    }
    return (
      <>
        <span className="text-blue-600 dark:text-blue-400">{t('hrmImport.ready')}</span>
        {/* A department or designation the company does not have yet: made when the row is saved. */}
        {!!row.check.notes?.length && (
          <ul className="list-disc pl-4 text-warning">
            {row.check.notes.map((note, at) => (
              <li key={at}>{errorText(note)}</li>
            ))}
          </ul>
        )}
      </>
    );
  };

  const fieldHasError = (row: GridRow, key: string) => !!row.check?.errors?.some((error) => error.field === key);

  return (
    <>
      <HelmetTitle title={t('hrmImport.title')} />

      <div className="rounded-sm p-4 shadow-default">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div className="w-64">
            <BranchDropdown
              value={branchId}
              onChange={(event: any) => setBranchId(String(event.target.value))}
              className="w-full p-2 text-sm font-medium"
              branchDdl={branches}
              disabled={!!saving}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLoading
              onClick={() => navigate(routes.hrms_employee_list)}
              buttonLoading={false}
              label={t('employeeList.title')}
              className="px-4 py-2"
              icon={<FiArrowLeft />}
            />
            <ButtonLoading
              onClick={downloadTemplate}
              buttonLoading={downloading}
              label={t('hrmImport.downloadTemplate')}
              className="px-4 py-2"
              icon={<FiDownload />}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded bg-primary px-3 py-2 text-sm font-medium text-white">
              <FiUpload />
              {t('uiLabel.Upload')}
              <Input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFile} disabled={!!saving || columns.length === 0} />
            </label>
          </div>
        </div>

        <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">{t('hrmImport.hint')}</p>

        {rows.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm dark:text-[rgb(var(--c-text))]">
            <span>{t('uiLabel.Rows')}: {rows.length}</span>
            <span className="text-green-600">{t('uiLabel.Saved')}: {rows.length - pending.length}</span>
            <span className="text-red-500">{t('hrmImport.countToFix')}: {toFix}</span>
          </div>
        )}

        <div className="overflow-x-auto rounded border border-[rgb(var(--c-border))]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-[rgb(var(--c-text))]">
              <tr>
                <th className="px-2 py-2 text-center">#</th>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-2 py-2">
                    {label(column.key)}
                    {column.required && <span className="text-red-500"> *</span>}
                  </th>
                ))}
                <th className="min-w-64 px-2 py-2">{t('uiLabel.Status')}</th>
                <th className="px-2 py-2 text-center" style={{ width: rowActionsWidth(1) }}>{t('employeeList.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke dark:divide-strokedark">
              {rows.length === 0 ? (
                <tr>
                  {/* Left, not centred: the table is wider than the screen, and a
                      centred line sits out of sight. */}
                  <td colSpan={columns.length + 3} className="px-3 py-4 text-left text-gray-500 dark:text-gray-400">
                    {t('hrmImport.emptyHint')}
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id} className={`align-top dark:text-[rgb(var(--c-text))] ${row.saved ? 'bg-green-50 dark:bg-green-900/10' : ''}`}>
                    <td className="px-2 py-1 text-center">{index + 1}</td>
                    {columns.map((column) => (
                      <td key={column.key} className="px-1 py-1">
                        <Input
                          value={row.data[column.key] ?? ''}
                          // Held while Check runs: its answers come back by position.
                          disabled={row.saved || !!saving || checking}
                          onChange={(event) => editCell(row.id, column.key, event.target.value)}
                          className={fieldClass('sm', `w-full min-w-28 ${FIELD_TRANSPARENT} ${fieldHasError(row, column.key) ? 'border-red-500!' : ''}`)}
                        />
                      </td>
                    ))}
                    <td className="px-2 py-1 text-sm">{statusCell(row)}</td>
                    <td className="px-1 py-1 text-center">
                      {!row.saved && (
                        <RowActions>
                          <RowAction icon={FiTrash2} tone="danger" title={t('uiLabel.Remove')} disabled={!!saving || checking} onClick={() => removeRow(row.id)} />
                        </RowActions>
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
              {t('hrmImport.savingProgress', { done: saving.done, total: saving.total })}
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
            label={saving ? t('uiLabel.Saving...') : t('hrmImport.save', { n: pending.length })}
            className="px-6 py-2"
            icon={<FiCheck />}
          />
        </div>
      </div>
    </>
  );
};

export default EmployeeImport;
