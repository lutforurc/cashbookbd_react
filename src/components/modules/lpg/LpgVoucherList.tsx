import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { FiEdit2, FiEye, FiPrinter, FiRotateCcw, FiSearch, FiTrash2 } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import Pagination from '../../utils/utils-functions/Pagination';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import { tabPill, TabLabel } from '../../utils/others/RouteTabs';
import { hasPermission } from '../../utils/permissionChecker';
import httpService from '../../services/httpService';
import { LPG_TRX_API, LPG_TRX_ROUTES, LPG_VOUCHER_TYPES, ROW_ICON_CHIP, day, failToast, lpgEditPath, lpgList, lpgTypePermission, money, unwrap } from './lpgTrxShared';
import { LpgBackButton, qty } from './lpgShared';
import HeldPane from '../../utils/others/HeldPane';

const PER_PAGE = 20;
const iso = (d: Date | null) => (d ? dayjs(d).format('YYYY-MM-DD') : undefined);

/** Every LPG voucher of the branch: purchase, sale, empties, damaged, swap and owed opening. */
const LpgVoucherList = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  const can = (key: string) => hasPermission(permissions, key);
  const [type, setType] = useState('');
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [party, setParty] = useState<{ value: any; label: string } | null>(null);
  // A report's Edit on an LPG voucher lands here with its number to search for.
  const location = useLocation();
  const [search, setSearch] = useState<string>((location.state as any)?.voucherAutoEditNo ?? '');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ rows: any[]; lastPage: number; total: number }>({ rows: [], lastPage: 1, total: 0 });
  const [loading, setLoading] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [toDelete, setToDelete] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async (nextPage = page) => {
    setLoading(true);
    try {
      const data = unwrap(
        await httpService.get(LPG_TRX_API.vouchers, {
          params: { type: type || undefined, from: iso(from), to: iso(to), party: party?.value || undefined, q: search.trim() || undefined, page: nextPage, per_page: PER_PAGE },
        }),
      );
      setResult({
        rows: Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [],
        lastPage: Number(data?.last_page) || 1,
        total: Number(data?.total) || 0,
      });
      setPage(nextPage);
    } catch (error) {
      failToast(error, t('lpgTrx:loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, resetTick]);

  const reset = () => {
    setFrom(null);
    setTo(null);
    setParty(null);
    setSearch('');
    setResetTick((x) => x + 1);
  };

  const remove = async () => {
    setDeleting(true);
    try {
      unwrap(await httpService.post(LPG_TRX_API.remove(toDelete.id)));
      toast.success(t('lpgTrx:deleted'));
      setToDelete(null);
      void load(page);
    } catch (error) {
      failToast(error, t('lpgTrx:deleteFailed'));
    } finally {
      setDeleting(false);
    }
  };

  const typeName = (value: any) => t(`lpgTrx:types.${LPG_VOUCHER_TYPES[Number(value)] ?? 'sale'}`);
  const th = 'px-3 py-2 font-medium whitespace-nowrap';
  const td = 'px-3 py-2 align-top text-[rgb(var(--c-text))]';

  return (
    <div className="pb-6">
      <HelmetTitle title={t('lpgTrx:titles.list')} left={<LpgBackButton />} />

      <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-[rgb(var(--c-border))] pb-2">
        {['', ...Object.keys(LPG_VOUCHER_TYPES)].map((key) => (
          <button key={key || 'all'} type="button" onClick={() => setType(key)} className={tabPill(type === key)}>
            <TabLabel>{key ? typeName(key) : t('lpgTrx:types.all')}</TabLabel>
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-full md:w-60">
          <InputElement
            id="lpgSearch"
            name="search"
            label={t('lpgTrx:search')}
            placeholder={t('lpgTrx:searchHint')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load(1)}
            className="w-full"
          />
        </div>
        <div className="w-full md:w-40">
          <InputDatePicker
            onRange={(from, to) => {
              setFrom(from);
              setTo(to);
            }} id="lpgFrom" name="from" label={t('lpgTrx:from')} selectedDate={from} setSelectedDate={setFrom} setCurrentDate={() => undefined} isClearable className="w-full" />
        </div>
        <div className="w-full md:w-40">
          <InputDatePicker id="lpgTo" name="to" label={t('lpgTrx:to')} selectedDate={to} setSelectedDate={setTo} setCurrentDate={() => undefined} isClearable className="w-full" />
        </div>
        <div className="w-full md:w-64">
          <label className="mb-1 block text-sm">{t('lpgTrx:party')}</label>
          <DdlMultiline id="lpgListParty" name="party" acType={'3'} placeholder={t('lpgTrx:anyParty')} value={party} onSelect={(o: any) => setParty(o?.value ? { value: o.value, label: o.label } : null)} />
        </div>
        <ButtonLoading onClick={() => void load(1)} buttonLoading={loading} label={t('lpgTrx:searchButton')} className="mr-0 whitespace-nowrap" icon={<FiSearch className="text-lg" />} />
        <ButtonLoading onClick={reset} buttonLoading={false} label={t('lpgTrx:reset')} className="mr-0 whitespace-nowrap" icon={<FiRotateCcw className="text-lg" />} />
      </div>

      {/* The column names stay in view; only the rows scroll. */}
      <HeldPane switchKey={type}>
      <div className="max-h-[calc(100vh-25rem)] min-h-60 overflow-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('lpgTrx:vrNo')}</th>
              <th className={th}>{t('lpgTrx:date')}</th>
              <th className={th}>{t('lpgTrx:type')}</th>
              <th className={th}>{t('lpgTrx:party')}</th>
              <th className={th}>{t('lpgTrx:cylinders')}</th>
              <th className={`${th} text-right`}>{t('lpgTrx:total')}</th>
              <th className={th}>{t('lpgTrx:actions')}</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => {
              const editPath = lpgEditPath(row);
              // Openings (no mtm_id, or owed opening) change only on the Opening screens.
              const canChange = Boolean(row.mtm_id) && Number(row.type) !== 7 && can(lpgTypePermission(row.type));
              return (
                <tr
                  key={row.id}
                  onClick={() => navigate(LPG_TRX_ROUTES.view(row.id))}
                  className="cursor-pointer border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] hover:bg-[rgb(var(--c-primary)/0.06)]"
                >
                  <td className={`${td} whitespace-nowrap font-medium`}>{row.vr_no || (row.mtm_id ? `#${row.id}` : t('lpgTrx:opening'))}</td>
                  <td className={`${td} whitespace-nowrap`}>{day(row.vr_date)}</td>
                  <td className={`${td} whitespace-nowrap`}>{typeName(row.type)}</td>
                  <td className={td}>{row.customer_name || row.party_name || '-'}</td>
                  <td className={td}>
                    {lpgList(row.lines)
                      .map((l: any) =>
                        l.kind === 'item'
                          ? `${l.product_name ?? ''} ×${qty(l.qty)}`
                          : `${l.brand_name ?? ''} ${l.size_name ?? ''} ${t(`lpgTrx:kinds.${l.kind}`, l.kind)} ×${qty(l.qty)}`,
                      )
                      .join(', ') || '-'}
                  </td>
                  <td className={`${td} whitespace-nowrap text-right`}>{Number(row.total) ? money(row.total) : '-'}</td>
                  <td className={td}>
                    <div className="flex flex-nowrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <IconButton icon={<FiEye className="h-4 w-4" />} tone="primary" className={ROW_ICON_CHIP} title={t('lpgTrx:view')} onClick={() => navigate(LPG_TRX_ROUTES.view(row.id))} />
                      {editPath && canChange ? (
                        <IconButton icon={<FiEdit2 className="h-4 w-4" />} tone="warning" className={ROW_ICON_CHIP} title={t('lpgTrx:edit')} onClick={() => navigate(editPath)} />
                      ) : null}
                      <IconButton icon={<FiPrinter className="h-4 w-4" />} tone="primary" className={ROW_ICON_CHIP} title={t('lpgTrx:print')} onClick={() => navigate(`${LPG_TRX_ROUTES.view(row.id)}?print=1`)} />
                      {canChange ? (
                        <IconButton icon={<FiTrash2 className="h-4 w-4" />} tone="danger" className={ROW_ICON_CHIP} title={t('lpgTrx:delete')} onClick={() => setToDelete(row)} />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {result.rows.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('lpgTrx:loading') : t('lpgTrx:none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </HeldPane>

      {result.lastPage > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2 text-sm">
          <span className="text-[rgb(var(--c-text-muted))]">{t('lpgTrx:totalCount', { count: result.total })}</span>
          <Pagination currentPage={page} totalPages={result.lastPage} handlePageChange={(p) => void load(p)} />
        </div>
      )}

      <ConfirmModal
        show={Boolean(toDelete)}
        title={t('lpgTrx:deleteTitle')}
        message={t('lpgTrx:deleteMessage', { no: toDelete?.vr_no || `#${toDelete?.id ?? ''}` })}
        confirmLabel={t('lpgTrx:delete')}
        cancelLabel={t('lpgTrx:cancel')}
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
};

export default LpgVoucherList;
