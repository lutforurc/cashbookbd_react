import React, { useEffect, useRef, useState } from 'react';
import LogoLoader from '../../../common/Loader/LogoLoader';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { FiMinus, FiPlus, FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import httpService from '../../services/httpService';
import { API_BRANCH_TRANSFER_COMPARISON_URL } from '../../services/apiRoutes';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import Loader from '../../../common/Loader';
import SearchInput from '../../utils/fields/SearchInput';
import PrintFontInput from '../../utils/fields/PrintFontInput';
import Table from '../../utils/others/Table';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import SelectOption from '../../utils/utils-functions/SelectOption';
import Pagination from '../../utils/utils-functions/Pagination';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import ChallanPrint from '../warehouse-transfer/ChallanPrint';
import { useCashBankPaper } from '../reports/cashbook/useCashBankPaper';
import { toBranchChallanData } from '../../utils/print-designer/papers/branchChallanPaper';
import ComparisonPanel from '../warehouse-transfer/ComparisonPanel';
import { getBranchTransferDetails } from '../warehouse-transfer/warehouseTransferSlice';
import { getBranchReceived } from './warehouseReceivedSlice';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../utils/utils-functions/appDate';
import { RowAction, RowActions, rowActionsWidth } from '../../utils/fields/RowActions';

interface ReceiveListProps {
  refreshKey?: number;
}

const pickFirst = (row: any, keys: string[]) => {
  for (const key of keys) {
    if (row?.[key] !== undefined && row?.[key] !== null && row?.[key] !== '') {
      return row[key];
    }
  }
  return '';
};

/**
 * The date as the rest of the app writes it: 15/08/2026, not 2026-08-15.
 *
 * Through dayjs rather than by splitting on the dashes, because the API sends
 * the day on its own in some rows and with a time attached in others, and a
 * split would hand back "15 00:00:00" for the second kind.
 */
const asDate = (value: any) =>
  value && dayjs(value).isValid() ? dayjs(value).format(appDayjsFormat()) : '-';

const ReceiveList = ({ refreshKey = 0 }: ReceiveListProps) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const received = useSelector((s: any) => s.branchReceived);
  // A receive is a row of inventory_transfer_masters like an issue is, so the
  // transfer details endpoint serves the print for both.
  const transferDetails = useSelector((s: any) => s.branchTransfer?.details);

  const [search, setSearchValue] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number | string>(10);
  // How the printed challan is set out, as on the Transfer List.
  const [printRows, setPrintRows] = useState<number>(0);
  const [printFont, setPrintFont] = useState<number>(11);

  const handlePrintRowsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setPrintRows(Number.isFinite(value) && value > 0 ? value : 0);
  };

  const handlePrintFontChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setPrintFont(Number.isFinite(value) && value > 0 ? value : 11);
  };
  const [searchLoading, setSearchLoading] = useState(false);
  const [printingId, setPrintingId] = useState<number | string | null>(null);
  // One receive compared at a time, as on the Transfer List.
  const [comparedReceiveId, setComparedReceiveId] = useState<number | null>(null);
  const [comparison, setComparison] = useState<any | null>(null);
  const [comparingId, setComparingId] = useState<number | null>(null);

  /**
   * Opens what was sent against what arrived.
   *
   * Handed a receive, the endpoint answers about the issue behind it, so the
   * receiving branch sees the same figures the issuing one does -- including
   * anything received against that issue on another note.
   */
  const toggleComparison = async (receiveId: number) => {
    if (comparedReceiveId === receiveId) {
      setComparedReceiveId(null);
      setComparison(null);
      return;
    }

    setComparingId(receiveId);
    try {
      const response = await httpService.get(
        `${API_BRANCH_TRANSFER_COMPARISON_URL}${receiveId}`,
      );
      setComparison(response?.data?.data?.data ?? null);
      setComparedReceiveId(receiveId);
    } catch {
      toast.error(t('stockUi.transferList.compareLoadFailed'));
      setComparedReceiveId(null);
      setComparison(null);
    } finally {
      setComparingId(null);
    }
  };

  const printRef = useRef<HTMLDivElement>(null);
  const printReceiveNote = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('stockUi.challan.receivedChallan'),
  });
  // The branch's saved branch_challan Paper Layout where there is one; ChallanPrint where not.
  const paper = useCashBankPaper('branch_challan', t('stockUi.challan.receivedChallan'));

  // Fetch the receive's lines by id, then print once the hidden component has
  // re-rendered with them. Mirrors the Transfer List challan print.
  const handlePrint = (id: number | string) => {
    if (printingId) return;
    setPrintingId(id);
    dispatch(getBranchTransferDetails(id))
      .unwrap()
      .then((payload: any) =>
        setTimeout(
          () =>
            void paper.print(
              () =>
                toBranchChallanData({
                  master: payload?.master,
                  details: payload?.details || [],
                  heading:
                    Number(payload?.master?.transfer_type) === 2
                      ? t('stockUi.challan.receivedChallan')
                      : t('uiLabel.Delivery Challan'),
                  dateText: (value) => dayjs(value).format(appDayjsFormat()),
                }),
              () => printReceiveNote(),
              { rowsPerPage: Number(printRows), fontSize: Number(printFont) },
            ),
          300,
        ),
      )
      .catch(() => {})
      .finally(() => setTimeout(() => setPrintingId(null), 400));
  };

  useEffect(() => {
    dispatch(getBranchReceived({ page, perPage, search, status_filter: statusFilter }));
  }, [dispatch, page, perPage, refreshKey, statusFilter]);

  const handleSearch = () => {
    setSearchLoading(true);
    setCurrentPage(1);
    setPage(1);
    dispatch(getBranchReceived({ page: 1, perPage, search, status_filter: statusFilter }));
    setTimeout(() => setSearchLoading(false), 150);
  };

  const handleSelectChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = event.target.value;
    setPerPage(selected === '' ? '' : Number(selected));
    setCurrentPage(1);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    setCurrentPage(nextPage);
  };

  const totalPages = Number(received?.pagination?.lastPage || 1);
  const tableData = Array.isArray(received?.data) ? received.data : [];

  const columns = [
    {
      // Ahead of the serial, in the Action icons' blue -- same place and same
      // look as the Transfer List, so it reads as one feature seen twice.
      key: 'compare',
      // + and the row number in one column: two of them took a wide strip
      // between them (owner, 29 Dec 2026).
      header: '#',
      width: '80px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any, index: number) => {
        const id = Number(row?.id || 0);
        if (!id) return <span>{index + 1}</span>;
        const isOpen = comparedReceiveId === id;

        return (
          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              title={isOpen ? t('stockUi.transferList.hideCompare') : t('stockUi.transferList.showCompare')}
              onClick={() => toggleComparison(id)}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-blue-500/40 text-blue-500 transition hover:border-blue-500 hover:bg-blue-500/10"
            >
              {comparingId === id ? (
                <LogoLoader size={14} />
              ) : isOpen ? (
                <FiMinus className="cursor-pointer w-4 h-4" />
              ) : (
                <FiPlus className="cursor-pointer w-4 h-4" />
              )}
            </Button>
            <span className="min-w-4 text-left">{index + 1}</span>
          </div>
        );
      },
    },
    {
      key: 'vr_no',
      header: t('uiLabel.Voucher'),
      width: '130px',
      headerClass: 'whitespace-nowrap',
      cellClass: 'whitespace-nowrap',
      render: (row: any) => (
        <span>
          {pickFirst(row, ['vr_no', 'receive_no', 'transfer_no', 'voucher_no']) || '-'}
          {row?.issue_vr_no ? (
            <span className="block text-xs text-[rgb(var(--c-text-muted))]">against {row.issue_vr_no}</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('uiLabel.Status'),
      headerClass: 'text-center w-40',
      cellClass: 'text-center w-40',
      render: (row: any) =>
        row?.is_mismatch ? (
          <span className="inline-block animate-pulse rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-red-400 dark:bg-red-900/40 dark:text-red-300">
            ⚠ Mismatch Found
          </span>
        ) : (
          <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            ✔ Fully Received
          </span>
        ),
    },
    {
      key: 'transfer_date',
      header: t('uiLabel.Date'),
      width: '115px',
      headerClass: 'whitespace-nowrap',
      cellClass: 'whitespace-nowrap',
      render: (row: any) => (
        <span>{asDate(pickFirst(row, ['receive_date', 'transfer_date', 'date', 'vr_date']))}</span>
      ),
    },
    {
      key: 'from_branch',
      header: t('uiLabel.From'),
      headerClass: 'w-56',
      cellClass: 'w-56',
      render: (row: any) => (
        <span>{pickFirst(row, ['from_branch_name', 'from_branch', 'branch_from']) || '-'}</span>
      ),
    },
    {
      key: 'to_branch',
      header: t('uiLabel.To'),
      headerClass: 'w-56',
      cellClass: 'w-56',
      render: (row: any) => (
        <span>{pickFirst(row, ['to_branch_name', 'to_branch', 'branch_to']) || '-'}</span>
      ),
    },
    {
      key: 'product',
      header: t('uiLabel.Product'),
      render: (row: any) => <span>{pickFirst(row, ['product_name', 'product']) || '-'}</span>,
    },
    {
      key: 'qty',
      header: t('uiLabel.Qty'),
      headerClass: 'text-right w-24',
      cellClass: 'text-right w-24',
      render: (row: any) => (
        <span>{thousandSeparator(Number(pickFirst(row, ['qty', 'quantity']) || 0))}</span>
      ),
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right w-28',
      cellClass: 'text-right w-28',
      render: (row: any) => (
        <span>{thousandSeparator(Number(pickFirst(row, ['rate', 'unit_price']) || 0))}</span>
      ),
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      headerClass: 'text-right w-30',
      cellClass: 'text-right w-30',
      render: (row: any) => {
        const qty = Number(pickFirst(row, ['qty', 'quantity']) || 0);
        const rate = Number(pickFirst(row, ['rate', 'unit_price']) || 0);
        return <span>{thousandSeparator(qty * rate)}</span>;
      },
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: rowActionsWidth(1),
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => (
        <RowActions>
          <RowAction kind="print" title={t('stockUi.whReceive.printTip')} disabled={printingId === row.id} onClick={() => handlePrint(row.id)} />
        </RowActions>
      ),
    },
  ];

  return (
    <div className="mt-6">
   
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 [&>:last-child]:ml-auto">
        {/* Per page, search and its button stay together on one line. */}
        <div className="flex min-w-[min(320px,100%)] flex-[1_1_320px] items-center gap-2 sm:max-w-xl">
          <SelectOption onChange={handleSelectChange} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <SearchInput search={search} setSearchValue={setSearchValue} onEnter={handleSearch} className="w-full text-nowrap" />
          </div>
          <div className="w-40 shrink-0">
            <DropdownCommon
              id="receive_status_filter"
              name="status_filter"
              label=""
              data={[
                { id: '', name: 'All Status' },
                { id: 'received', name: '✔ Fully Received' },
                { id: 'mismatch', name: '⚠ Mismatch Found' },
              ]}
              value={statusFilter}
              onChange={(e: any) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
                setPage(1);
              }}
            />
          </div>
          <ButtonLoading
            onClick={handleSearch}
            buttonLoading={searchLoading}
            label={t('uiLabel.Search')}
            icon={<FiSearch className="mr-2 h-4 w-4" />}
            className="whitespace-nowrap"
          />
        </div>

        {/* Both belong to the printed challan, not to the list, and are set
            out as the Transfer List sets them out. */}
        <div className="flex items-end gap-2">
          <div>
            
            <PrintFontInput
 id="receiveChallanFont"
 name="receiveChallanFont"
 label=""
 value={String(printFont)}
 onChange={handlePrintFontChange}
 type="text"
 className="w-20! text-center text-sm font-medium"
            />
          </div>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        {received?.isLoading ? <Loader /> : ''}
        <Table
          columns={columns}
          data={tableData}
          className=""
          renderRowExpansion={(row: any) =>
            comparedReceiveId === Number(row?.id) && comparison ? (
              <ComparisonPanel
                comparison={comparison}
                onClose={() => toggleComparison(Number(row?.id))}
              />
            ) : null
          }
        />
        {totalPages > 1 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            handlePageChange={handlePageChange}
          />
        ) : (
          ''
        )}
      </div>

      {/* Hidden — react-to-print pulls from this ref on demand. */}
      <div className="hidden">
        <ChallanPrint
          ref={printRef}
          master={transferDetails?.master}
          details={transferDetails?.details || []}
          rowsPerPage={printRows}
          fontSize={printFont}
        />
      </div>
      {paper.node}
    </div>
  );
};

export default ReceiveList;
