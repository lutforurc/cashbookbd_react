import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { hasPermission } from '../../utils/permissionChecker';
import routes from '../../services/appRoutes';
import { getImportFiles } from './importSlice';
import { IMPORT_STATUSES, IMPORT_STATUS_CHIP, dateFromIso, fmt, fmtDay, isoFromDate } from './importConstants';
import type { ImportFileListRow } from './importTypes';
import { withImportGate } from './ImportGate';

export const ImportStatusChip = ({ status }: { status: string }) => {
  const { t } = useTranslation('common');
  return (
    <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${IMPORT_STATUS_CHIP[status] || IMPORT_STATUS_CHIP.draft}`}>
      {t(`importFile.status.${status}`, status)}
    </span>
  );
};

/** Import Files: every import file of the branch, filtered by status, date and number. */
const ImportFiles = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  // The dashboard's pipeline opens this list on one status. No date is preset:
  // empty from/to means every file, and the user may still pick dates.
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<ImportFileListRow[]>([]);
  const [loading, setLoading] = useState(false);

  const run = () => {
    setLoading(true);
    dispatch(getImportFiles({ status, from_date: from || undefined, to_date: to || undefined, search }))
      .unwrap()
      .then((data: any) => setRows(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []))
      .catch((message: string) => message && toast.error(message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = (key: keyof ImportFileListRow) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);

  const th = 'px-3 py-2 font-medium';
  const td = 'px-3 py-2 text-[rgb(var(--c-text))]';

  return (
    <div className="pb-6">
      <HelmetTitle title={t('importFile.listTitle')} />

      {/* The four fields share the width; Search and New File sit at the right. */}
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="contents [&>*]:min-w-[min(150px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1">
        <div>
          <DropdownCommon
            id="importStatus"
            name="status"
            label={t('importFile.statusLabel')}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            data={[{ id: '', name: t('importFile.allStatuses') }, ...IMPORT_STATUSES.map((s) => ({ id: s, name: t(`importFile.status.${s}`) }))]}
          />
        </div>
        <div>
          <InputDatePicker
            onRange={(from, to) => {
              ((d) => setFrom(isoFromDate(d)))(from);
              ((d) => setTo(isoFromDate(d)))(to);
            }}
            id="importFrom"
            name="from"
            label={t('importFile.from')}
            selectedDate={dateFromIso(from)}
            setSelectedDate={(d) => setFrom(isoFromDate(d))}
            setCurrentDate={() => undefined}
            isClearable
            className="w-full"
          />
        </div>
        <div>
          <InputDatePicker
            id="importTo"
            name="to"
            label={t('importFile.to')}
            selectedDate={dateFromIso(to)}
            setSelectedDate={(d) => setTo(isoFromDate(d))}
            setCurrentDate={() => undefined}
            isClearable
            className="w-full"
          />
        </div>
        <div className="flex-[2]!">
          <InputElement
            id="importSearch"
            name="search"
            label={t('importFile.search')}
            placeholder={t('importFile.searchHint')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            className="w-full"
          />
        </div>
        </div>
        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
        <ButtonLoading
          onClick={run}
          buttonLoading={loading}
          label={t('importFile.searchButton')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiSearch className="text-lg" />}
        />
        {hasPermission(permissions, 'import.file.create') && (
          <ButtonLoading
            onClick={() => navigate(routes.import_file_new)}
            buttonLoading={false}
            label={t('importFile.newFile')}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiPlus className="text-lg" />}
          />
        )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.fileNo')}</th>
              <th className={th}>{t('importFile.date')}</th>
              <th className={th}>{t('importFile.supplier')}</th>
              <th className={th}>{t('importFile.piNo')}</th>
              <th className={th}>{t('importFile.lcNo')}</th>
              <th className={th}>{t('importFile.lcExpiry')}</th>
              <th className={th}>{t('importFile.statusLabel')}</th>
              <th className={`${th} text-right`}>{t('importFile.items')}</th>
              <th className={`${th} text-right`}>{t('importFile.totalForeign')}</th>
              <th className={`${th} text-right`}>{t('importFile.totalBdt')}</th>
              <th className={`${th} text-right`}>{t('importFile.costBdt')}</th>
              <th className={`${th} text-right`}>{t('importFile.landedBdt')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => navigate(routes.import_file_edit.replace(':id', String(row.id)))}
                className="cursor-pointer border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] hover:bg-[rgb(var(--c-primary)/0.06)]"
              >
                <td className={`${td} font-medium`}>{row.file_no}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDay(row.created_at)}</td>
                <td className={td}>
                  {row.supplier_name || (row.country ? null : '-')}
                  {row.country ? (
                    <span className="text-xs text-[rgb(var(--c-text-muted))]">
                      {row.supplier_name ? ' · ' : ''}
                      {row.country}
                    </span>
                  ) : null}
                </td>
                <td className={td}>{row.pi_no || '-'}</td>
                <td className={td}>{row.lc_no || '-'}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDay(row.lc_expiry_date) || '-'}</td>
                <td className={td}>
                  <ImportStatusChip status={row.status} />
                </td>
                <td className={`${td} text-right`}>{fmt(row.item_count, 0)}</td>
                <td className={`${td} text-right whitespace-nowrap`}>
                  {fmt(row.total_foreign)} <span className="text-xs text-[rgb(var(--c-text-muted))]">{row.currency}</span>
                </td>
                <td className={`${td} text-right`}>{fmt(row.total_bdt)}</td>
                <td className={`${td} text-right`}>{fmt(row.cost_bdt)}</td>
                <td className={`${td} text-right font-semibold`}>{fmt(row.landed_bdt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={12} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('importFile.loading') : t('importFile.noFiles')}
                </td>
              </tr>
            ) : (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-head))] font-semibold">
                <td className={td} colSpan={9}>
                  {t('importFile.totalRow', { count: rows.length })}
                </td>
                <td className={`${td} text-right`}>{fmt(total('total_bdt'))}</td>
                <td className={`${td} text-right`}>{fmt(total('cost_bdt'))}</td>
                <td className={`${td} text-right`}>{fmt(total('landed_bdt'))}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default withImportGate(ImportFiles);
