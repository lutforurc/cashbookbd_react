import { ICON_BUTTON_QUIET } from '../../../../theme/buttonStyles';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiPlus, FiRefreshCcw, FiX } from 'react-icons/fi';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { TAB_BAR, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import Loader from '../../../../common/Loader';
import Pagination from '../../../utils/utils-functions/Pagination';
import ActionButtons from '../../../utils/fields/ActionButton';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import InputDatePicker from '../../../utils/fields/DatePicker';
import SearchInput from '../../../utils/fields/SearchInput';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { matchesWords } from '../../../utils/utils-functions/searchText';

import httpService from '../../../services/httpService';
import { API_HOTEL_ITEM_STOCK_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { rowActionsWidth } from '../../../utils/fields/RowActions';
import HeldPane from '../../../utils/others/HeldPane';

/**
 * The hotel's store of expense items -- what went out, and what is left.
 *
 *   Entries        issues (to a building, perhaps an event), openings, counts
 *   Stock Balance  opening, bought, adjusted, issued, closing -- per item, with
 *                  each item's own ledger a click away
 *
 * ⚠️ THE ITEMS ARE ASSETS → ITEMS OF KIND EXPENSE (meat, soap, shampoo), bought
 * on the Asset & Inventory Purchase screen. They were charged to their expense head
 * the day they were bought; everything here is QUANTITY, and the value column is
 * information -- closing quantity at the average price paid -- never a Balance
 * Sheet figure.
 *
 * ⚠️ THE OLD AMENITY ISSUES (material issues of shop products) ARE NOT LISTED.
 * They stay where they were, as history, on the Material Issue screens.
 */

/** Translation keys -- translated where drawn, so a language switch reaches them. */
const KIND_LABEL: Record<string, string> = {
  issue: 'uiLabel.Issue',
  opening: 'uiLabel.Opening',
  adjust: 'hotelUi.amenityIssue.countAdjustment',
};

const KIND_CLASS: Record<string, string> = {
  issue: 'bg-sky-100 text-sky-900 dark:bg-sky-500/25 dark:text-sky-50',
  opening: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-50',
  adjust: 'bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-50',
};

const asDate = (value: string) => (value ? dayjs(value).toDate() : null);
const asText = (date: Date | null) => (date ? dayjs(date).format('YYYY-MM-DD') : '');
const qty = (value: any) => Number(Number(value ?? 0).toFixed(3));
const showDate = (value: any) => (value ? dayjs(value).format(appDayjsFormat()) : '');

const AmenityIssue = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'entries' | 'balance'>('entries');

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Amenity Issue')} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className={TAB_BAR.replace('mb-3 ', '')}>
          {(['entries', 'balance'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={tabPill(tab === key)}
            >
              <TabLabel>{key === 'entries' ? t('uiLabel.Entries') : t('hotelUi.amenityIssue.stockBalance')}</TabLabel>
            </button>
          ))}
        </div>

        {/* On a phone Issue and Opening share a line and Count Adjustment,
            too long to fit beside them, takes the next one whole. */}
        <div className="keep-size flex flex-wrap gap-2 max-sm:w-full max-sm:[&>button]:basis-[calc(50%-0.25rem)] max-sm:[&>button]:grow max-sm:[&>button:last-child]:basis-full">
          <ButtonLoading
            onClick={() => navigate(`${routes.hotel_amenity_issue_new}?kind=issue`)}
            label={t('uiLabel.Issue')}
            variant="primary"
            icon={<FiPlus size={16} />}
          />
          <ButtonLoading
            onClick={() => navigate(`${routes.hotel_amenity_issue_new}?kind=opening`)}
            label={t('uiLabel.Opening')}
            icon={<FiPlus size={16} />}
          />
          <ButtonLoading
            onClick={() => navigate(`${routes.hotel_amenity_issue_new}?kind=adjust`)}
            label={t('uiLabel.Count Adjustment')}
            icon={<FiPlus size={16} />}
          />
        </div>
      </div>

      <HeldPane switchKey={tab}>{tab === 'entries' ? <Entries /> : <StockBalance />}</HeldPane>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const Entries = () => {
  const { t } = useTranslation();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [to, setTo] = useState(dayjs().format('YYYY-MM-DD'));
  const [search, setSearch] = useState('');
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [open, setOpen] = useState<Record<number, any[]>>({});

  // ⚠️ THE NEWEST READ WINS. A filter change on page 3 sends page 3 and then
  // page 1; whichever came back last used to be painted, so the old page
  // could appear under the new filter. Each read takes a ticket, and only the
  // latest ticket may write.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const ticket = ++latest.current;
    setLoading(true);

    try {
      const res = await httpService.get(`${API_HOTEL_ITEM_STOCK_URL}/moves`, {
        params: { page, per_page: 10, kind: kind || undefined, from, to, search: search.trim() || undefined },
      });
      if (ticket !== latest.current) return;

      const paginator = res?.data?.data?.data ?? {};

      setRows(Array.isArray(paginator.data) ? paginator.data : []);
      setTotalPages(Number(paginator.last_page) || 1);
    } catch (error: any) {
      if (ticket !== latest.current) return;

      setRows([]);
      toast.error(error?.response?.data?.message || t('hotelUi.amenityIssue.errReadEntries'));
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, [page, kind, from, to, search]);

  useEffect(() => {
    load();
  }, [load]);

  // A filter change starts again from the first page.
  useEffect(() => {
    setPage(1);
  }, [kind, from, to, search]);

  const toggle = async (id: number) => {
    if (open[id]) {
      setOpen(({ [id]: _, ...rest }) => rest);
      return;
    }

    try {
      const res = await httpService.get(`${API_HOTEL_ITEM_STOCK_URL}/moves/${id}`);
      const move = res?.data?.data?.data ?? {};
      setOpen((prev) => ({ ...prev, [id]: move.lines ?? [] }));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.amenityIssue.errReadEntry'));
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await httpService.post(`${API_HOTEL_ITEM_STOCK_URL}/delete/${id}`, {});

      if (!res?.data?.success) {
        toast.error(res?.data?.message || t('hotelUi.amenityIssue.errDelete'));
        return;
      }

      toast.success(res.data.message || t('hotelUi.amenityIssue.deleted'));
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.amenityIssue.errDelete'));
    }
  };

  const columns = useMemo(
    () => [
      {
        key: 'move_no',
        header: t('uiLabel.No'),
        render: (row: any) => (
          <button
            type="button"
            className="text-left text-primary hover:underline"
            title={t('hotelUi.amenityIssue.showItems')}
            onClick={() => toggle(row.id)}
          >
            {row.move_no}
          </button>
        ),
      },
      { key: 'move_date', header: t('uiLabel.Date'), render: (row: any) => showDate(row.move_date) },
      {
        key: 'kind',
        header: t('uiLabel.Type'),
        render: (row: any) => (
          <span className={`rounded px-1.5 py-0.5 text-xs ${KIND_CLASS[row.kind] ?? ''}`}>
            {KIND_LABEL[row.kind] ? t(KIND_LABEL[row.kind]) : row.kind}
          </span>
        ),
      },
      {
        key: 'building_name',
        header: t('uiLabel.Building'),
        render: (row: any) => row.building_name || <span className="text-gray-400">—</span>,
      },
      {
        key: 'booking_no',
        header: t('hotelUi.amenityIssue.event'),
        render: (row: any) => row.booking_no || <span className="text-gray-400">—</span>,
      },
      {
        key: 'received_by',
        header: t('hotelUi.amenityIssueForm.receivedBy'),
        render: (row: any) => row.received_by || <span className="text-gray-400">—</span>,
      },
      { key: 'item_count', header: t('uiLabel.Items'), headerClass: 'text-center', cellClass: 'text-center' },
      {
        key: 'total_qty',
        header: t('hotelUi.amenityIssue.totalQty'),
        headerClass: 'text-right',
        cellClass: 'text-right tabular-nums',
        render: (row: any) => qty(row.total_qty),
      },
      {
        key: 'action',
        header: t('uiLabel.Action'),
        width: rowActionsWidth(1),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => (
          <ActionButtons
            row={row}
            showDelete
            handleDelete={remove}
            showConfirmId={confirmId}
            setShowConfirmId={setConfirmId}
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [confirmId, open, load, t],
  );

  return (
    <div>
      <div className="mb-2 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 md:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:grid-cols-12">
        <div className="xl:col-span-3">
          <SearchInput
            id="moveSearch"
            label={t('uiLabel.Search')}
            placeholder={t('hotelUi.amenityIssue.searchPh')}
            search={search}
            setSearchValue={setSearch}
            className="w-full"
          />
        </div>
        <div className="xl:col-span-3">
          <DropdownCommon
            id="moveKind"
            name="moveKind"
            label={t('uiLabel.Type')}
            data={[
              { id: '', name: t('uiLabel.All types') },
              { id: 'issue', name: t('uiLabel.Issue') },
              { id: 'opening', name: t('uiLabel.Opening') },
              { id: 'adjust', name: t('hotelUi.amenityIssue.countAdjustment') },
            ]}
            value={kind}
            onChange={(e: any) => setKind(e.target.value)}
            description=""
          />
        </div>
        <div className="xl:col-span-2">
          <InputDatePicker
            onRange={(from, to) => {
              ((date: Date | null) => setFrom(asText(date)))(from);
              ((date: Date | null) => setTo(asText(date)))(to);
            }}
            id="moveFrom"
            name="moveFrom"
            label={t('uiLabel.From')}
            selectedDate={asDate(from)}
            setSelectedDate={(date: Date | null) => setFrom(asText(date))}
            setCurrentDate={(date: Date | null) => setFrom(asText(date))}
            className="w-full"
          />
        </div>
        <div className="xl:col-span-2">
          <InputDatePicker
            id="moveTo"
            name="moveTo"
            label={t('uiLabel.To')}
            selectedDate={asDate(to)}
            setSelectedDate={(date: Date | null) => setTo(asText(date))}
            setCurrentDate={(date: Date | null) => setTo(asText(date))}
            className="w-full"
          />
        </div>
        <div className="xl:col-span-2 max-sm:[&>button]:w-full">
          <ButtonLoading onClick={load} label={t('uiLabel.Refresh')} icon={<FiRefreshCcw size={16} />} />
        </div>
      </div>

      <div className="relative">
        {loading ? <Loader /> : null}
        <Table
          columns={columns}
          data={rows}
          getRowKey={(row: any) => row.id}
          renderRowExpansion={(row: any) =>
            open[row.id] ? (
              <div className="bg-gray-50 px-6 py-2 text-sm dark:bg-meta-4/40">
                {open[row.id].map((line: any) => (
                  <div key={line.id} className="flex justify-between gap-4 py-0.5">
                    <span>
                      {line.item_name ?? `#${line.item_id}`}
                      <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">{line.head_name}</span>
                    </span>
                    <span className="tabular-nums">
                      {row.kind === 'adjust' ? t('hotelUi.amenityIssue.countedPrefix', { n: qty(line.counted) }) : ''}
                      {row.kind === 'issue' ? qty(-line.quantity) : `${line.quantity > 0 ? '+' : ''}${qty(line.quantity)}`}{' '}
                      {line.unit_name ?? ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : null
          }
          noDataMessage={t('hotelUi.amenityIssue.noDataEntries')}
        />
      </div>

      {totalPages > 1 ? (
        <div className="mt-2">
          <Pagination currentPage={page} totalPages={totalPages} handlePageChange={setPage} />
        </div>
      ) : null}
    </div>
  );
};

/* ------------------------------------------------------------------ */

const StockBalance = () => {
  const { t } = useTranslation();
  const [from, setFrom] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [to, setTo] = useState(dayjs().format('YYYY-MM-DD'));
  const [headId, setHeadId] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [ledger, setLedger] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(`${API_HOTEL_ITEM_STOCK_URL}/balance`, {
        params: { from, to, head_id: headId || undefined },
      });

      if (res?.data?.success === false) {
        toast.error(res.data.message || t('hotelUi.amenityIssue.errReadStock'));
        return;
      }

      setData(res?.data?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.amenityIssue.errReadStock'));
    } finally {
      setLoading(false);
    }
  }, [from, to, headId]);

  useEffect(() => {
    load();
  }, [load]);

  const openLedger = async (row: any) => {
    try {
      const res = await httpService.get(`${API_HOTEL_ITEM_STOCK_URL}/ledger/${row.item_id}`, {
        params: { from, to },
      });
      setLedger(res?.data?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.amenityIssue.errReadLedger'));
    }
  };

  const rows = useMemo(() => {
    const all = Array.isArray(data?.rows) ? data.rows : [];
    return all.filter((row: any) => matchesWords(row.item_name, search));
  }, [data, search]);

  const number = (key: string, header: string, signed = false) => ({
    key,
    header,
    headerClass: 'text-right',
    cellClass: 'text-right tabular-nums',
    render: (row: any) => {
      const value = qty(row[key]);
      return value ? `${signed && value > 0 ? '+' : ''}${value}` : <span className="text-gray-400">0</span>;
    },
  });

  const columns = [
    {
      key: 'item_name',
      header: t('uiLabel.Item'),
      render: (row: any) => (
        <button
          type="button"
          className="text-left text-primary hover:underline"
          title={t('hotelUi.amenityIssue.openLedger')}
          onClick={() => openLedger(row)}
        >
          {row.item_name}
          <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">{row.unit_name}</span>
        </button>
      ),
    },
    { key: 'head_name', header: t('uiLabel.Head') },
    number('opening', t('uiLabel.Opening')),
    number('bought', t('hotelUi.amenityIssue.bought')),
    number('adjusted', t('hotelUi.amenityIssue.adjusted'), true),
    number('issued', t('hotelUi.amenityIssue.issued')),
    {
      key: 'closing',
      header: t('uiLabel.Balance'),
      headerClass: 'text-right',
      cellClass: 'text-right tabular-nums font-semibold',
      render: (row: any) => (
        <span className={qty(row.closing) < 0 ? 'text-rose-600' : ''}>{qty(row.closing)}</span>
      ),
    },
    {
      key: 'value',
      header: t('hotelUi.amenityIssue.approxValue'),
      headerClass: 'text-right',
      cellClass: 'text-right tabular-nums',
      render: (row: any) => (Number(row.value) ? thousandSeparator(Number(row.value)) : '—'),
    },
  ];

  return (
    <div>
      <div className="mb-2 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <SearchInput
            id="balanceSearch"
            label={t('uiLabel.Search')}
            placeholder={t('hotelUi.amenityIssue.itemNamePh')}
            search={search}
            setSearchValue={setSearch}
            className="w-full"
          />
        </div>
        <div className="lg:col-span-3">
          <DropdownCommon
            id="balanceHead"
            name="balanceHead"
            label={t('uiLabel.Head')}
            data={[
              { id: '', name: t('hotelUi.amenityIssue.allHeads') },
              ...(Array.isArray(data?.heads) ? data.heads : []).map((h: any) => ({ id: String(h.id), name: h.name })),
            ]}
            value={headId}
            onChange={(e: any) => setHeadId(e.target.value)}
            description=""
          />
        </div>
        <div className="lg:col-span-2">
          <InputDatePicker
            onRange={(from, to) => {
              ((date: Date | null) => setFrom(asText(date)))(from);
              ((date: Date | null) => setTo(asText(date)))(to);
            }}
            id="balanceFrom"
            name="balanceFrom"
            label={t('uiLabel.From')}
            selectedDate={asDate(from)}
            setSelectedDate={(date: Date | null) => setFrom(asText(date))}
            setCurrentDate={(date: Date | null) => setFrom(asText(date))}
            className="w-full"
          />
        </div>
        <div className="lg:col-span-2">
          <InputDatePicker
            id="balanceTo"
            name="balanceTo"
            label={t('uiLabel.To')}
            selectedDate={asDate(to)}
            setSelectedDate={(date: Date | null) => setTo(asText(date))}
            setCurrentDate={(date: Date | null) => setTo(asText(date))}
            className="w-full"
          />
        </div>
        <div className="lg:col-span-2 max-sm:[&>button]:w-full">
          <ButtonLoading onClick={load} buttonLoading={loading} label={t('uiLabel.Run')} icon={<FiRefreshCcw size={16} />} />
        </div>
      </div>

      {data?.note ? (
        <p className="mb-2 text-xs leading-snug text-gray-500 dark:text-gray-400">{data.note}</p>
      ) : null}

      <div className="relative">
        {loading && !data ? <Loader /> : null}
        <Table
          columns={columns}
          data={rows}
          perPage={20}
          getRowKey={(row: any) => row.item_id}
          footerRows={
            rows.length
              ? [
                  [
                    { label: t('hotelUi.amenityIssue.totalApproxValue'), colSpan: 7, className: 'text-right' },
                    { label: thousandSeparator(Number(data?.total_value ?? 0)), className: 'text-right' },
                  ],
                ]
              : undefined
          }
          noDataMessage={t('hotelUi.amenityIssue.noDataBalance')}
        />
      </div>

      {ledger ? (
        <div className="mt-4 rounded border border-[rgb(var(--c-border))] p-3">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-black dark:text-white">
                {t('hotelUi.amenityIssue.ledgerTitle', { name: ledger.item?.name ?? '' })}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('hotelUi.amenityIssue.ledgerSub', {
                  head: ledger.item?.head_name ?? '',
                  from: showDate(ledger.from),
                  to: showDate(ledger.to),
                  opening: qty(ledger.opening),
                  unit: ledger.item?.unit_name ?? '',
                  closing: qty(ledger.closing),
                })}
              </p>
            </div>
            <button
              type="button"
              aria-label={t('hotelUi.amenityIssue.closeLedger')}
              onClick={() => setLedger(null)}
              className={ICON_BUTTON_QUIET}
            >
              <FiX size={18} />
            </button>
          </div>

          <Table
            bordered
            columns={[
              { key: 'date', header: t('uiLabel.Date'), render: (r: any) => showDate(r.date) },
              { key: 'ref', header: t('uiLabel.Reference') },
              {
                key: 'kind',
                header: t('uiLabel.Type'),
                render: (r: any) =>
                  r.kind === 'purchase'
                    ? t('hotelUi.amenityIssue.purchase')
                    : KIND_LABEL[r.kind]
                      ? t(KIND_LABEL[r.kind])
                      : r.kind,
              },
              { key: 'note', header: t('uiLabel.Note'), render: (r: any) => r.note || '' },
              {
                key: 'in',
                header: t('uiLabel.In'),
                headerClass: 'text-right',
                cellClass: 'text-right tabular-nums',
                render: (r: any) => (r.in ? qty(r.in) : ''),
              },
              {
                key: 'out',
                header: t('uiLabel.Out'),
                headerClass: 'text-right',
                cellClass: 'text-right tabular-nums',
                render: (r: any) => (r.out ? qty(r.out) : ''),
              },
              {
                key: 'balance',
                header: t('uiLabel.Balance'),
                headerClass: 'text-right',
                cellClass: 'text-right tabular-nums font-semibold',
                render: (r: any) => qty(r.balance),
              },
            ]}
            data={ledger.rows ?? []}
            noDataMessage={t('hotelUi.amenityIssue.noMovement')}
          />
        </div>
      ) : null}
    </div>
  );
};

export default AmenityIssue;
