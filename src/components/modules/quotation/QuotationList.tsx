import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiRotateCcw, FiSearch } from 'react-icons/fi';
import dayjs from 'dayjs';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import Pagination from '../../utils/utils-functions/Pagination';
import { tabPill, TabLabel } from '../../utils/others/RouteTabs';
import { hasPermission } from '../../utils/permissionChecker';
import httpService from '../../services/httpService';
import { API_QUOTATION_LIST_URL } from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import { ExpiredBadge, QuotationActions, QuotationStatusChip, day, failToast, money, quotationNo, unwrap } from './quotationShared';
import HeldPane from '../../utils/others/HeldPane';

// The tab -> the list's `status` filter. Expired is computed by the server.
const TABS: { key: string; status: string }[] = [
  { key: 'all', status: '' },
  { key: 'draft', status: '1' },
  { key: 'sent', status: '2' },
  { key: 'accepted', status: '3' },
  { key: 'partly', status: '7' },
  { key: 'converted', status: '5' },
  { key: 'expired', status: 'expired' },
  { key: 'rejected', status: '4' },
];

const PER_PAGE = 20;
const iso = (d: Date | null) => (d ? dayjs(d).format('YYYY-MM-DD') : '');

/** Quotation List: every quotation of the branch, latest revision only. */
const QuotationList = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  const [tab, setTab] = useState('');
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [customer, setCustomer] = useState<{ value: any; label: string } | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ rows: any[]; lastPage: number; total: number }>({ rows: [], lastPage: 1, total: 0 });
  const [loading, setLoading] = useState(false);
  const [resetTick, setResetTick] = useState(0);

  // Reset clears every filter; the effect below reloads once the cleared values are in state.
  const reset = () => {
    setFrom(null);
    setTo(null);
    setCustomer(null);
    setSearch('');
    setResetTick((n) => n + 1);
  };

  const load = async (nextPage = page, status = tab) => {
    setLoading(true);
    try {
      const data = unwrap(
        await httpService.get(API_QUOTATION_LIST_URL, {
          params: {
            status: status || undefined,
            from: iso(from) || undefined,
            to: iso(to) || undefined,
            customer_id: customer?.value || undefined,
            search: search.trim() || undefined,
            page: nextPage,
            per_page: PER_PAGE,
            latest_only: 1,
          },
        }),
      );
      setResult({
        rows: Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [],
        lastPage: Number(data?.last_page) || 1,
        total: Number(data?.total) || 0,
      });
      setPage(nextPage);
    } catch (error) {
      failToast(error, t('quotation.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1, tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, resetTick]);

  const th = 'px-3 py-2 font-medium whitespace-nowrap';
  const td = 'px-3 py-2 align-top text-[rgb(var(--c-text))]';

  return (
    <div className="pb-6">
      <HelmetTitle title={t('quotation.listTitle')} />

      <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-[rgb(var(--c-border))] pb-2">
        {TABS.map((one) => (
          <button key={one.key} type="button" onClick={() => setTab(one.status)} className={tabPill(tab === one.status)}>
            <TabLabel>{t(`quotation.tabs.${one.key}`)}</TabLabel>
          </button>
        ))}
      </div>

      {/* On a phone Search and Reset share a line and New Quotation takes the
          one under them, rather than New Quotation splitting the two. */}
      <div className="mb-3 flex flex-wrap items-end gap-2 max-sm:[&>button]:flex-1">
        <div className="w-full md:w-40">
          <InputDatePicker
            onRange={(from, to) => {
              setFrom(from);
              setTo(to);
            }}
            id="quotationFrom"
            name="from"
            label={t('quotation.from')}
            selectedDate={from}
            setSelectedDate={setFrom}
            setCurrentDate={() => undefined}
            isClearable
            className="w-full"
          />
        </div>
        <div className="w-full md:w-40">
          <InputDatePicker
            id="quotationTo"
            name="to"
            label={t('quotation.to')}
            selectedDate={to}
            setSelectedDate={setTo}
            setCurrentDate={() => undefined}
            isClearable
            className="w-full"
          />
        </div>
        <div className="w-full md:w-64">
          <label className="mb-1 block text-sm">{t('quotation.customer')}</label>
          <DdlMultiline
            id="quotationCustomer"
            name="customer"
            acType={'3'}
            placeholder={t('quotation.anyCustomer')}
            value={customer}
            onSelect={(option: any) => setCustomer(option?.value ? { value: option.value, label: option.label } : null)}
          />
        </div>
        <div className="w-full md:w-60">
          <InputElement
            id="quotationSearch"
            name="search"
            label={t('quotation.search')}
            placeholder={t('quotation.searchHint')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load(1)}
            className="w-full"
          />
        </div>
        <ButtonLoading
          onClick={() => void load(1)}
          buttonLoading={loading}
          label={t('quotation.searchButton')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiSearch className="text-lg" />}
        />
        {hasPermission(permissions, 'quotation.create') && (
          <ButtonLoading
            onClick={() => navigate(routes.quotation_new)}
            buttonLoading={false}
            label={t('quotation.newQuotation')}
            variant="primary"
            className="whitespace-nowrap text-center mr-0 max-sm:order-last max-sm:basis-full"
            icon={<FiPlus className="text-lg" />}
          />
        )}
        <ButtonLoading
          onClick={reset}
          buttonLoading={false}
          label={t('quotation.reset')}
          className="whitespace-nowrap text-center mr-0"
          icon={<FiRotateCcw className="text-lg" />}
        />
      </div>

      <HeldPane switchKey={tab}>
      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('quotation.no')}</th>
              <th className={th}>{t('quotation.date')}</th>
              <th className={th}>{t('quotation.customerOrProspect')}</th>
              <th className={th}>{t('quotation.validUntil')}</th>
              <th className={`${th} text-right`}>{t('quotation.total')}</th>
              <th className={th}>{t('quotation.statusLabel')}</th>
              <th className={th}>{t('quotation.invoices')}</th>
              <th className={th}>{t('quotation.actionsLabel')}</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => navigate(routes.quotation_view.replace(':id', String(row.id)))}
                className="cursor-pointer border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] hover:bg-[rgb(var(--c-primary)/0.06)]"
              >
                <td className={`${td} whitespace-nowrap font-medium`}>{quotationNo(row)}</td>
                <td className={`${td} whitespace-nowrap`}>{day(row.quotation_date)}</td>
                <td className={td}>
                  {row.customer_name || row.prospect_name || '-'}
                  {!row.customer_id && row.prospect_name ? (
                    <span className="block text-xs text-[rgb(var(--c-text-muted))]">
                      {t('quotation.prospect')}
                      {row.prospect_mobile ? ` · ${row.prospect_mobile}` : ''}
                    </span>
                  ) : null}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {day(row.valid_until) || '-'} {row.is_expired ? <ExpiredBadge /> : null}
                </td>
                <td className={`${td} text-right whitespace-nowrap`}>{money(row.total)}</td>
                <td className={td}>
                  <QuotationStatusChip status={row.status} />
                </td>
                <td className={td}>{row.invoiced ? t('quotation.invoicedYes') : '-'}</td>
                <td className={td}>
                  <QuotationActions row={row} compact onChanged={() => void load(page)} />
                </td>
              </tr>
            ))}
            {result.rows.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={8} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {loading ? t('quotation.loading') : t('quotation.none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </HeldPane>

      {result.lastPage > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2 text-sm">
          <span className="text-[rgb(var(--c-text-muted))]">{t('quotation.totalCount', { count: result.total })}</span>
          <Pagination currentPage={page} totalPages={result.lastPage} handlePageChange={(p) => void load(p)} />
        </div>
      )}
    </div>
  );
};

export default QuotationList;
