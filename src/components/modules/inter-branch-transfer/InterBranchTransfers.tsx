import { FIELD_SELECT, fieldClass } from '../../../theme/fieldStyles';
import { buttonClass, rowActionClass } from '../../../theme/buttonStyles';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { FiCheckCircle, FiCheckSquare, FiInbox, FiRotateCcw, FiSend } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import httpService from '../../services/httpService';
import {
  API_INTERBRANCH_TRANSFER_INCOMING_URL,
  API_INTERBRANCH_TRANSFER_OUTGOING_URL,
} from '../../services/apiRoutes';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import { TAB_BAR, tabPill, TabLabel } from '../../utils/others/RouteTabs';
import Pagination from '../../utils/utils-functions/Pagination';
import InputDatePicker from '../../utils/fields/DatePicker';
import { hasPermission } from '../../utils/permissionChecker';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { formatDayMonthYear, chartDateTime } from '../../utils/utils-functions/formatDate';
import ReceiveTransferModal, { ReceivableTransfer } from './ReceiveTransferModal';
import ReverseTransferModal, { ReversibleTransfer } from './ReverseTransferModal';
import HeldPane from '../../utils/others/HeldPane';

type Tab = 'incoming' | 'outgoing';

const STATUS_OPTIONS = [
  { value: '', label: 'uiLabel.All' },
  { value: '1', label: 'stockUi.interBranch.pendingReceive' },
  { value: '2', label: 'uiLabel.Received' },
];

const STATUS_LABELS: Record<number, string> = {
  1: 'stockUi.interBranch.pendingReceive',
  2: 'uiLabel.Received',
  3: 'uiLabel.Cancelled',
  4: 'uiLabel.Reversed',
};

const STATUS_STYLES: Record<number, string> = {
  2: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  3: 'bg-slate-200 text-slate-600 dark:bg-gray-700 dark:text-slate-300',
  4: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
};

const StatusBadge = ({ status, label }: { status: number; label?: string }) => {
  const { t } = useTranslation();
  return (
  <span
    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
      STATUS_STYLES[status] ?? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
    }`}
  >
    {label || (STATUS_LABELS[status] ? t(STATUS_LABELS[status]) : '-')}
  </span>
  );
};

/**
 * Incoming and Outgoing inter-branch money transfers.
 *
 * The sender does not come here to send: a transfer is opened by an
 * Inter-Branch line on the Cash Payment, Bank Payment or Payment Entry screen.
 * This screen is where either branch watches it -- and where the destination
 * receives it.
 */
const InterBranchTransfers = ({ user }: any) => {
  const { t } = useTranslation();
  const settings = useSelector((state: any) => state.settings);
  const permissions = settings?.data?.permissions ?? [];
  const canReceive = hasPermission(permissions, 'interbranch.transfer.receive');
  const canReverse = hasPermission(permissions, 'interbranch.transfer.reverse');
  // The receipt-only reversal has its own key; receiving does not imply it.
  const canReverseReceipt = hasPermission(permissions, 'inter_branch.receipt.reverse');

  const [tab, setTab] = useState<Tab>('incoming');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage] = useState(15);
  const [totalPages, setTotalPages] = useState(1);

  const [status, setStatus] = useState('');
  const [reference, setReference] = useState('');
  const [fromDate, setFromDate] = useState<Date | null>(null);
  const [toDate, setToDate] = useState<Date | null>(null);

  const [receiveTarget, setReceiveTarget] = useState<ReceivableTransfer | null>(null);
  const [reverseTarget, setReverseTarget] = useState<
    (ReversibleTransfer & { scope: 'receipt' | 'full' }) | null
  >(null);

  const url = tab === 'incoming' ? API_INTERBRANCH_TRANSFER_INCOMING_URL : API_INTERBRANCH_TRANSFER_OUTGOING_URL;

  const load = useCallback(() => {
    setLoading(true);
    const params: any = { page, per_page: perPage };
    if (status) params.status = status;
    if (reference) params.reference = reference;
    if (fromDate) params.from_date = fromDate.toISOString().split('T')[0];
    if (toDate) params.to_date = toDate.toISOString().split('T')[0];

    httpService
      .get(url, { params })
      .then((res) => {
        const payload = res?.data?.data?.data;
        setRows(Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : []);
        setTotalPages(Number(payload?.last_page || 1));
      })
      .catch((err) => {
        setRows([]);
        toast.error(err?.response?.data?.message || err?.message || t('stockUi.interBranch.loadFailed'));
      })
      .finally(() => setLoading(false));
  }, [url, page, perPage, status, reference, fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [tab]);

  const resetFilters = () => {
    setStatus('');
    setReference('');
    setFromDate(null);
    setToDate(null);
    setPage(1);
  };

  const columns = [
    {
      key: 'branch',
      header: tab === 'incoming' ? t('stockUi.interBranch.sendingBranch') : t('stockUi.interBranch.destinationBranch'),
      render: (row: any) => (
        <span className="font-medium">
          {tab === 'incoming' ? row.from_branch_name : row.to_branch_name}
        </span>
      ),
    },
    {
      key: 'reference',
      header: t('stockUi.interBranch.transferRef'),
      render: (row: any) => <span className="font-mono text-xs">{row.reference}</span>,
    },
    {
      key: 'payment_date',
      header: t('uiLabel.Payment Date'),
      render: (row: any) => formatDayMonthYear(row.payment_date),
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => (
        <span className="font-semibold">{thousandSeparator(Number(row.amount) || 0)}</span>
      ),
    },
    {
      key: 'note',
      header: t('uiLabel.Note'),
      render: (row: any) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">{row.note || '-'}</span>
      ),
    },
    ...(tab === 'outgoing'
      ? [
          {
            key: 'received_by',
            header: t('uiLabel.Received By'),
            render: (row: any) => row.received_by_name || '-',
          },
          {
            key: 'received_at',
            header: t('stockUi.interBranch.receivedDateTime'),
            render: (row: any) => (row.received_at ? chartDateTime(row.received_at) : '-'),
          },
          {
            key: 'vouchers',
            header: t('uiLabel.Vouchers'),
            render: (row: any) => (
              <span className="text-xs">
                {row.payment_vr_no ? <span title={t('uiLabel.Payment Voucher')}>{row.payment_vr_no}</span> : '-'}
                {row.receipt_vr_no ? <span className="ml-1 text-emerald-600">→ {row.receipt_vr_no}</span> : null}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      header: t('uiLabel.Status'),
      render: (row: any) => (
        <div>
          <StatusBadge status={row.status} label={row.status_label} />
          {Number(row.status) === 4 && row.reversal_reason ? (
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {row.reversal_reason}
              {row.reversed_by_name ? ` — ${row.reversed_by_name}` : ''}
              {row.reversed_at ? `, ${formatDayMonthYear(row.reversed_at)}` : ''}
            </p>
          ) : null}
          {Number(row.status) === 1 && row.last_event?.event === 'receipt_reversed' ? (
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {t('stockUi.interBranch.receiptReversed', { date: formatDayMonthYear(row.last_event.at) })}
              {row.last_event.user_name ? ` ${t('stockUi.interBranch.byUser', { name: row.last_event.user_name })}` : ''}
              {row.last_event.branch_name ? ` (${row.last_event.branch_name})` : ''}
              {row.last_event.reason ? ` — ${row.last_event.reason}` : ''}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '170px',
      render: (row: any) => {
        const isPending = Number(row.status) === 1;
        const isReceived = Number(row.status) === 2;
        const showReceive = tab === 'incoming' && isPending && canReceive;
        // Incoming = Reverse Receipt (its own key); outgoing = Reverse Transfer.
        // An approved voucher is final (the API refuses it too): a full
        // reversal undoes both legs, a receipt reversal only the receipt.
        const approved = tab === 'outgoing'
          ? Boolean(row.payment_is_approved || row.receipt_is_approved)
          : Boolean(row.receipt_is_approved);
        const showReverse = isReceived && !approved && (tab === 'outgoing' ? canReverse : canReverseReceipt);
        const showApproved = isReceived && approved;

        if (!showReceive && !showReverse && !showApproved) {
          return <span className="text-xs text-slate-400">—</span>;
        }

        return (
          <div className="flex items-center gap-2">
            {showApproved ? (
              <span
                title={t('stockUi.interBranch.approvedNoReverse')}
                className="inline-flex items-center gap-1 rounded-sm bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
              >
                <FiCheckCircle className="text-sm" /> {t('uiLabel.Approved')}
              </span>
            ) : null}
            {showReceive ? (
              <button
                type="button"
                onClick={() =>
                  setReceiveTarget({
                    id: row.id,
                    reference: row.reference,
                    amount: row.amount,
                    from_branch_id: row.from_branch_id,
                    from_branch_name: row.from_branch_name,
                    payment_date: row.payment_date,
                    note: row.note,
                  })
                }
                className={rowActionClass('primary', 'gap-1')}
              >
                <FiCheckSquare className="text-sm" /> {t('uiLabel.Receive')}
              </button>
            ) : null}
            {showReverse ? (
              <button
                type="button"
                onClick={() =>
                  setReverseTarget({
                    id: row.id,
                    reference: row.reference,
                    amount: row.amount,
                    from_branch_name: row.from_branch_name,
                    to_branch_name: row.to_branch_name,
                    payment_date: row.payment_date,
                    receipt_date: row.receipt_date,
                    received_by_name: row.received_by_name,
                    // The sending branch undoes the whole transfer; the
                    // destination undoes only its own receipt.
                    scope: tab === 'outgoing' ? 'full' : 'receipt',
                  })
                }
                className={rowActionClass('outline', 'gap-1 text-danger! border-danger!')}
              >
                <FiRotateCcw className="text-sm" /> {tab === 'outgoing' ? t('uiLabel.Reverse Transfer') : t('uiLabel.Reverse Receipt')}
              </button>
            ) : null}
          </div>
        );
      },
    },
  ];

  // The app's own tab pill, so these two read as the route tabs above them do.
  const tabClass = (value: Tab) => tabPill(tab === value);

  return (
    <div>
      <HelmetTitle title={t('menuLabel.Inter-Branch Transfers')} />

      <div className={TAB_BAR}>
        <button type="button" className={tabClass('incoming')} onClick={() => setTab('incoming')}>
          <FiInbox />
          <TabLabel>{t('stockUi.interBranch.incoming')}</TabLabel>
        </button>
        <button type="button" className={tabClass('outgoing')} onClick={() => setTab('outgoing')}>
          <FiSend />
          <TabLabel>{t('stockUi.interBranch.outgoing')}</TabLabel>
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[min(180px,100%)] flex-1 xl:min-w-[min(150px,100%)]">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Status')}</label>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={`${FIELD_SELECT} w-full px-2 text-sm`}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[min(180px,100%)] flex-1 xl:min-w-[min(150px,100%)]">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.From')}</label>
          <InputDatePicker
            onRange={(from, to) => {
              ((d: any) => { setFromDate(d); setPage(1); })(from);
              ((d: any) => { setToDate(d); setPage(1); })(to);
            }}
            className="w-full text-sm"
            selectedDate={fromDate}
            setSelectedDate={(d: any) => {
              setFromDate(d);
              setPage(1);
            }}
          />
        </div>

        <div className="min-w-[min(180px,100%)] flex-1 xl:min-w-[min(150px,100%)]">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.To')}</label>
          <InputDatePicker
            className="w-full text-sm"
            selectedDate={toDate}
            setSelectedDate={(d: any) => {
              setToDate(d);
              setPage(1);
            }}
          />
        </div>

        <div className="min-w-[min(180px,100%)] flex-1 xl:min-w-[min(150px,100%)]">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Reference')}</label>
          <input
            type="text"
            value={reference}
            onChange={(e) => {
              setReference(e.target.value);
              setPage(1);
            }}
            placeholder="IBT-…"
            className={fieldClass(undefined, 'w-full text-sm')}
          />
        </div>

        <button
          type="button"
          onClick={load}
          className={buttonClass('default', 'gap-1 px-4 text-sm')}
        >
          <FiCheckSquare /> {t('uiLabel.Apply')}
        </button>
        <button
          type="button"
          onClick={resetFilters}
          className={buttonClass('outline', 'gap-1 px-4 text-sm')}
        >
          <FiRotateCcw /> {t('uiLabel.Reset')}
        </button>
      </div>

      <HeldPane switchKey={tab}>
      <div className="mt-3 overflow-y-auto">
        {loading ? <Loader /> : null}
        <Table
          columns={columns as any}
          data={rows}
          perPage={rows.length || perPage}
          noDataMessage={
            tab === 'incoming'
              ? t('stockUi.interBranch.noIncoming')
              : t('stockUi.interBranch.noOutgoing')
          }
        />

        {totalPages > 1 ? (
          <div className="mt-3">
            <Pagination currentPage={page} totalPages={totalPages} handlePageChange={setPage} />
          </div>
        ) : null}
      </div>
      </HeldPane>

      <ReceiveTransferModal
        transfer={receiveTarget}
        onClose={() => setReceiveTarget(null)}
        onReceived={() => load()}
      />

      <ReverseTransferModal
        // Remount per transfer, so a reason typed for one never carries to the next.
        key={reverseTarget?.id ?? 'none'}
        transfer={reverseTarget}
        scope={reverseTarget?.scope ?? 'full'}
        onClose={() => setReverseTarget(null)}
        onReversed={() => load()}
      />
    </div>
  );
};

export default InterBranchTransfers;
