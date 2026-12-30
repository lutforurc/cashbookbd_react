import React, { useEffect, useMemo, useRef, useState } from "react";
import { iconButtonQuiet } from '../../../../theme/buttonStyles';
import { TABLE_FOOT, TABLE_LINE } from '../../../../theme/surfaceStyles';
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import { toast } from "react-toastify";
import { FiCheckSquare, FiClipboard, FiRotateCcw, FiX } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { appDayjsFormat } from "../../../utils/utils-functions/appDate";
import httpService from "../../../services/httpService";
import { API_REAL_ESTATE_BUYER_LEDGER_URL } from "../../../services/apiRoutes";
import { humanizeEnumText } from "../../../utils/hooks/humanizeEnumText";
import { CARD } from "../../../../theme/surfaceStyles";
import { IconButton } from "../../../../pages/UiElements/CustomButtons";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading, PrintButton } from "../../../../pages/UiElements/CustomButtons";
import routes from "../../../services/appRoutes";
import { fetchAreaDdl } from "../../real-estate/area/projectAreaSlice";
import { fetchProjectDdl } from "../../real-estate/project/projectSlice";
import { fetchBuildingDdl } from "../../real-estate/buildings/buildingsSlice";
// The house money format, shared on purpose: a figure here and the same figure
// on the allotment letter must be written the same way.
import { money } from "../../real-estate/sales/soldUnitReport";
import { formatMobile, useMobileFormat } from "../../../utils/utils-functions/mobileFormat";
import {
  fetchSalesSummary,
  SalesSummaryCustomer,
  SalesSummaryTotals,
} from "./salesSummarySlice";
import { placeOf, unitOf } from "./salesSummaryLines";
import SalesSummaryPrint from "./SalesSummaryPrint";
import { useDesignedPrint } from "../../quotation/reports/quotationReportPrint";
import { toSalesSummaryDocumentData } from "../../../utils/print-designer/papers/salesSummaryPapers";
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from "../../../utils/print-designer/paperScreenColumns";
import Table from "../../../utils/others/Table";
import { RowAction, RowActions, rowActionsWidth } from "../../../utils/fields/RowActions";
import { Button } from '../../../../pages/UiElements/CustomButtons';

const cell = `border ${TABLE_LINE} px-3 py-2`;

/**
 * The buyer, and under them what they bought — all in the one cell.
 *
 * Name, phone, then two lines per sale: where it is, and which one it is. A
 * buyer with two flats gets two pairs rather than a second row, so the amount
 * columns beside them stay one figure per customer.
 */
const CustomerCell: React.FC<{ customer: SalesSummaryCustomer }> = ({ customer }) => {
  const mobileFormat = useMobileFormat();

  return (
  <>
    <div className="font-medium">{customer.customer_name || "-"}</div>
    {customer.customer_mobile ? (
      <div className="text-xs text-[rgb(var(--c-text-muted))]">{formatMobile(customer.customer_mobile, mobileFormat)}</div>
    ) : null}
    {customer.units.map((unit) => (
      <div key={unit.sale_id} className="mt-1 text-xs text-gray-600 dark:text-gray-400">
        {placeOf(unit) ? <div>{placeOf(unit)}</div> : null}
        {unitOf(unit) ? <div>{unitOf(unit)}</div> : null}
      </div>
    ))}
  </>
  );
};

/**
 * Sales summary: one line per buyer, and what they still owe.
 *
 * Reads its own endpoint rather than the sold-units list's, because it answers
 * to its own permission -- real.estate.sales.summary, which is not what opens
 * the sales screen. The endpoint counts the money by the same rule the rest of
 * the module keeps (CONFIRMED payments only, a CONFIRMED refund taken off), so
 * a total here and a total on the sold-units list still agree.
 */
/** One line of the buyer ledger: a receipt, or one installment a receipt paid. */
interface LedgerRow {
  date: string;
  receipt_no: string | null;
  mode: string | null;
  type: string;
  installment_no: number | null;
  amount: number;
  status: string;
}

/**
 * The buyer's money in one popup: booking-side receipts and installment
 * collections, date by date, with the grand total the server counts the same
 * way as this report's Received. "Open Register" keeps the old road to the
 * Cheque / Receive Register for the buyer.
 */
const PaymentLedgerPopup: React.FC<{ customer: SalesSummaryCustomer; onClose: () => void; onOpenRegister: () => void }> = ({
  customer,
  onClose,
  onOpenRegister,
}) => {
  const { t } = useTranslation();
  const [data, setData] = useState<{ rows: LedgerRow[]; total: number } | null>(null);

  useEffect(() => {
    httpService
      .get(API_REAL_ESTATE_BUYER_LEDGER_URL, { params: { customer_id: customer.customer_id } })
      .then((res) => {
        if (res.data?.success !== true) throw new Error(res.data?.message);
        const d = res.data.data;
        setData({ rows: d?.rows ?? [], total: Number(d?.totals?.total_received ?? 0) });
      })
      .catch((err) => {
        toast.error(err?.message || t('uiLabel.No data found'));
        setData({ rows: [], total: 0 });
      });
  }, [customer.customer_id]);

  const known: Record<string, string> = {
    BOOKING: 'Booking',
    DOWN_PAYMENT: 'Down Payment',
    INSTALLMENT: 'Installment',
    REFUND: 'Refund',
    CASH: 'Cash',
    DISCOUNT: 'Discount',
    CONFIRMED: 'Confirmed',
    PENDING: 'Pending',
  };
  const word = (v?: string | null) => (v ? (known[v] ? t(`uiLabel.${known[v]}`) : humanizeEnumText(v)) : '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div className={`${CARD} flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl shadow-2xl`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 bg-[rgb(var(--c-button))] px-5 py-4 text-white">
          <div className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wide text-white/75">{t('uiLabel.Payment Ledger')}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">৳ {money(data?.total ?? customer.received_amount)}</div>
            <div className="mt-1 truncate text-sm text-white/75">
              {[customer.customer_name, customer.customer_mobile].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <IconButton icon={<FiX className="h-4 w-4" />} className="h-8 w-8 rounded-md border border-white/30 text-white! hover:bg-white/15" title={t('uiLabel.Close')} onClick={onClose} />
            <span className={`rounded-full bg-[rgb(var(--c-surface))] px-2.5 py-0.5 text-xs font-semibold ${Number(customer.due_amount) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
              {t('uiLabel.Due')} {money(customer.due_amount)}
            </span>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-2 text-sm">
          {!data ? (
            <div className="py-6 text-center text-[rgb(var(--c-text-muted))]">{t('uiLabel.Loading...')}</div>
          ) : data.rows.length === 0 ? (
            <div className="py-6 text-center text-[rgb(var(--c-text-muted))]">{t('uiLabel.No payments or installment collections yet.')}</div>
          ) : (
            data.rows.map((row, i) => {
              const confirmed = row.status === 'CONFIRMED';
              const signed = row.type === 'REFUND' ? -Number(row.amount) : Number(row.amount);
              return (
                <div key={i} className="flex items-center justify-between gap-3 border-b border-[rgb(var(--c-border))] py-2 last:border-b-0">
                  <div className="min-w-0">
                    <div className="truncate">
                      {[row.date ? dayjs(row.date).format(appDayjsFormat()) : '', row.receipt_no].filter(Boolean).join(' · ')}
                    </div>
                    <div className={`truncate text-xs ${confirmed ? 'text-[rgb(var(--c-text-muted))]' : 'text-amber-700'}`}>
                      {[
                        word(row.mode),
                        word(row.type) + (row.installment_no ? ` #${row.installment_no}` : ''),
                        confirmed ? '' : word(row.status),
                      ].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <div className={`shrink-0 font-semibold tabular-nums ${confirmed ? '' : 'text-[rgb(var(--c-text-muted))] line-through'}`}>{money(signed)}</div>
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[rgb(var(--c-border))] px-5 py-3 text-sm">
          <button type="button" className="text-xs font-medium text-[rgb(var(--c-button))] hover:underline" onClick={onOpenRegister}>
            {t('uiLabel.Open Register')}
          </button>
          <div className="font-semibold">
            {t('uiLabel.Total Received')}: <span className="tabular-nums">{money(data?.total ?? 0)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const SalesSummaryReport: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const printRef = useRef<HTMLDivElement>(null);

  const { rows, loading } = useSelector((state: any) => state.salesSummary);
  const areaDdl = useSelector((state: any) => state.realEstateArea?.areaDdl);
  const projectDdl = useSelector((state: any) => state.realEstateProjects?.projectDdl);
  const buildingDdl = useSelector((state: any) => state.buildings?.buildingDdl);

  const [areaId, setAreaId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [buildingId, setBuildingId] = useState("");

  const customers: SalesSummaryCustomer[] = Array.isArray(rows?.data) ? rows.data : [];

  const toOptions = (items: any, allLabel: string) => [
    { id: "", name: allLabel },
    ...(Array.isArray(items) ? items.map((i: any) => ({ id: i.value, name: i.label })) : []),
  ];

  const areaOptions = useMemo(() => toOptions(areaDdl, t('uiLabel.All Locations')), [areaDdl, t]);
  const projectOptions = useMemo(() => toOptions(projectDdl, t('uiLabel.All Projects')), [projectDdl, t]);
  const buildingOptions = useMemo(() => toOptions(buildingDdl, t('uiLabel.All Buildings')), [buildingDdl, t]);

  // ⚠️ FROM THE API TOTALS, WHICH COVER EVERY ROW THE FILTERS MATCHED -- not
  // from the rows currently on screen. The two agree while the whole report is
  // fetched, but a page limit (or the print sheet's own page split) would make
  // a foot added up from the visible rows a total of one page.
  const totals = useMemo(() => {
    const fromApi = rows?.totals as SalesSummaryTotals | undefined;

    if (fromApi) {
      return {
        total: Number(fromApi.total_amount || 0),
        received: Number(fromApi.received_amount || 0),
        due: Number(fromApi.due_amount || 0),
        customerCount: Number(fromApi.customer_count || 0),
      };
    }

    const summed = customers.reduce(
      (sum, customer) => ({
        total: sum.total + Number(customer.total_amount || 0),
        received: sum.received + Number(customer.received_amount || 0),
        due: sum.due + Number(customer.due_amount || 0),
      }),
      { total: 0, received: 0, due: 0 }
    );

    return { ...summed, customerCount: customers.length };
  }, [rows?.totals, customers]);

  const loadData = (override?: Record<string, any>) => {
    const params = {
      area_id: areaId ? Number(areaId) : undefined,
      project_id: projectId ? Number(projectId) : undefined,
      building_id: buildingId ? Number(buildingId) : undefined,
      ...(override ?? {}),
    };

    dispatch(fetchSalesSummary(params))
      .unwrap()
      .catch((message: string) => toast.error(message || t('reportUiB.reportLoadFailed')));
  };

  useEffect(() => {
    dispatch(fetchAreaDdl(""));
    dispatch(fetchProjectDdl(""));
    dispatch(fetchBuildingDdl(""));
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = () => {
    setAreaId("");
    setProjectId("");
    setBuildingId("");
    loadData({ area_id: undefined, project_id: undefined, building_id: undefined });
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('uiLabel.Sales Summary Report'),
  });

  // The branch's `sales_summary` layout from Paper Layout where one is saved;
  // none saved = SalesSummaryPrint, exactly as before.
  const designed = useDesignedPrint('sales_summary', t('uiLabel.Sales Summary Report'));
  const mobileFormat = useMobileFormat();

  /**
   * The buyer's receipts in the Cheque / Receive Register -- the popup's
   * Open Register. The popup itself (PaymentLedgerPopup) shows the ledger.
   *
   * Handed over as the account id, not as a name to search: it gathers every
   * payment against the buyer even where two flats put them on two bookings,
   * and it cannot drag in a second customer whose name reads the same. The name
   * goes along only so the register can say whose page it is showing.
   */
  const [ledgerOf, setLedgerOf] = useState<SalesSummaryCustomer | null>(null);
  const openRegister = (customer: SalesSummaryCustomer) =>
    navigate(
      `${routes.unit_payment_list}?customer_id=${customer.customer_id}` +
        `&customer_name=${encodeURIComponent(customer.customer_name || "")}`
    );

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Sales Summary
   * layout, the screen shows its columns, names, lines and Own format -- the
   * cells the print writes (paperScreenColumns.tsx) -- then the screen's own
   * Payment Ledger button, and the Grand Total under the paper's figure
   * columns. A due above nought still reads red. No layout: the old table.
   */
  const summaryPaper = usePaperTemplate('sales_summary', undefined);
  const summaryRows = useMemo(() => {
    if (!summaryPaper) return null;
    const adapted = toSalesSummaryDocumentData(customers, '', customers.length, placeOf, unitOf, (mobile) =>
      formatMobile(mobile, mobileFormat),
    ).products;
    return new Map<any, any>(customers.map((customer, index) => [customer, adapted?.[index]]));
  }, [summaryPaper, customers, mobileFormat]);
  const summaryColumns: any[] =
    summaryPaper && summaryRows
      ? [
          ...paperToScreenColumns(summaryPaper, {
            rowOf: (data) => summaryRows.get(data),
            lineClass: (data, _row, _line, column) =>
              column.field === 'ss_due' && Number(data?.due_amount) > 0 ? 'font-semibold text-red-600 dark:text-red-400' : '',
          }),
          {
            key: 'action',
            header: t('uiLabel.Action'),
            width: rowActionsWidth(1),
            headerClass: 'text-center',
            cellClass: 'text-center',
            render: (customer: SalesSummaryCustomer) => (
              <RowActions>
                <RowAction icon={FiClipboard} tone="success" title={t('uiLabel.Payment Ledger')} onClick={() => setLedgerOf(customer)} />
              </RowActions>
            ),
          },
        ]
      : [];

  const nameOf = (id: string, options: { id: any; name: string }[]) =>
    options.find((option) => String(option.id) === String(id))?.name || "";

  // What the sheet says it is showing, in the same words the filter row above
  // it uses -- a printed copy filed away has to carry its own filters.
  const filterLine = [
    `${t('tabLabel.Location')}: ${nameOf(areaId, areaOptions) || t('uiLabel.All Locations')}`,
    `${t('uiLabel.Project')}: ${nameOf(projectId, projectOptions) || t('uiLabel.All Projects')}`,
    `${t('uiLabel.Building')}: ${nameOf(buildingId, buildingOptions) || t('uiLabel.All Buildings')}`,
  ].join("  |  ");

  return (
    <>
      <HelmetTitle title={t('uiLabel.Sales Summary Report')} />
      {loading ? <Loader /> : null}

      {/* Four across only from xl: at tablet width a quarter could not hold
          Apply, Reset and Print, so there they take a row of their own. */}
      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-3 2xl:grid-cols-5">
        <DropdownCommon
          id="area_id"
          name="area_id"
          label={t('tabLabel.Location')}
          value={areaId}
          onChange={(e: any) => setAreaId(e.target.value)}
          className="mt-1 bg-transparent"
          data={areaOptions}
        />
        <DropdownCommon
          id="project_id"
          name="project_id"
          label={t('uiLabel.Project')}
          value={projectId}
          onChange={(e: any) => setProjectId(e.target.value)}
          className="mt-1 bg-transparent"
          data={projectOptions}
        />
        <DropdownCommon
          id="building_id"
          name="building_id"
          label={t('uiLabel.Building')}
          value={buildingId}
          onChange={(e: any) => setBuildingId(e.target.value)}
          className="mt-1 bg-transparent"
          data={buildingOptions}
        />

        <div className="mt-6 flex flex-wrap items-center gap-2 md:col-span-3 xl:col-span-2 max-sm:[&>button]:flex-1">
          <ButtonLoading
            onClick={() => loadData()}
            buttonLoading={loading}
            label={t('uiLabel.Apply')}
            icon={<FiCheckSquare />}
            className="px-6"
          />
          <ButtonLoading
            onClick={handleReset}
            buttonLoading={false}
            label={t('uiLabel.Reset')}
            icon={<FiRotateCcw />}
            className="px-4"
          />
          {designed.printBoxes}
          <PrintButton
            onClick={() =>
              designed.print(
                toSalesSummaryDocumentData(customers, filterLine, totals.customerCount, placeOf, unitOf, (mobile) =>
                  formatMobile(mobile, mobileFormat),
                ),
                handlePrint,
              )
            }
            label={t('uiLabel.Print')}
            className="px-6"
            disabled={!customers.length}
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        {summaryPaper && summaryRows ? (
          <Table
            tableClassName={PAPER_TABLE_CLASS}
            columns={summaryColumns}
            data={customers}
            getRowKey={(customer: any) => customer.customer_id}
            footerRows={
              customers.length
                ? [paperFootRow(summaryPaper, { ss_sales: money(totals.total), ss_received: money(totals.received), ss_due: money(totals.due) }, t('uiLabel.Grand Total'), 1)]
                : []
            }
          />
        ) : (
        <table className="min-w-full border-collapse text-left text-sm text-[rgb(var(--c-text))]">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs uppercase text-gray-800 dark:text-gray-300">
            <tr>
              <th className={`border ${TABLE_LINE} w-[1%] whitespace-nowrap px-2 py-2 text-center`}>#</th>
              <th className={cell}>{t('uiLabel.Customer Name')}</th>
              <th className={`${cell} w-40 text-right`}>{t('uiLabel.Sales Amount')}</th>
              <th className={`${cell} w-40 text-right`}>{t('uiLabel.Received Amt')}</th>
              <th className={`${cell} w-40 text-right`}>{t('uiLabel.Due Amt')}</th>
              <th className={`${cell} w-32 text-center`}>{t('uiLabel.Action')}</th>
            </tr>
          </thead>
          <tbody className="bg-[rgb(var(--c-table-body))]">
            {customers.length ? (
              customers.map((customer, index) => (
                <tr key={customer.customer_id} className="hover:bg-indigo-50 dark:hover:bg-gray-700">
                  <td className={`border ${TABLE_LINE} w-[1%] whitespace-nowrap px-2 py-2 text-center align-middle`}>{index + 1}</td>
                  <td className={`${cell} align-middle`}>
                    <CustomerCell customer={customer} />
                  </td>
                  <td className={`${cell} text-right align-middle`}>{money(customer.total_amount)}</td>
                  <td className={`${cell} text-right align-middle`}>{money(customer.received_amount)}</td>
                  <td
                    className={`${cell} text-right align-middle font-semibold ${
                      Number(customer.due_amount) > 0 ? "text-red-600 dark:text-red-400" : ""
                    }`}
                  >
                    {money(customer.due_amount)}
                  </td>
                  <td className={`${cell} text-center align-middle`}>
                    <Button
                      type="button"
                      title={t('uiLabel.Payment Ledger')}
                      aria-label={`${t('uiLabel.Payment Ledger')}: ${customer.customer_name}`}
                      onClick={() => setLedgerOf(customer)}
                      className={iconButtonQuiet('success')}
                    >
                      <FiClipboard />
                    </Button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-4 text-center text-[rgb(var(--c-text-muted))]">
                  {t('uiLabel.No data found')}
                </td>
              </tr>
            )}
          </tbody>
          {customers.length ? (
            <tfoot className={TABLE_FOOT}>
              <tr>
                <td className={`${cell} text-right`} colSpan={2}>
                  {t('uiLabel.Grand Total')}
                </td>
                <td className={`${cell} text-right`}>{money(totals.total)}</td>
                <td className={`${cell} text-right`}>{money(totals.received)}</td>
                <td className={`${cell} text-right`}>{money(totals.due)}</td>
                <td className={cell}></td>
              </tr>
            </tfoot>
          ) : null}
        </table>
        )}
      </div>

      {ledgerOf ? (
        <PaymentLedgerPopup customer={ledgerOf} onClose={() => setLedgerOf(null)} onOpenRegister={() => openRegister(ledgerOf)} />
      ) : null}

      {/* PRINT
          The `hidden` belongs on this wrapper and NOT on the node the ref
          points at: react-to-print clones the ref'd node, so a `hidden` on it
          is cloned too and the sheet comes out blank. That is what this report
          did, which is why it printed nothing. */}
      <div className="hidden">
        <SalesSummaryPrint
          ref={printRef}
          customers={customers}
          totals={totals}
          customerCount={totals.customerCount}
          filterLine={filterLine}
        />
      </div>
      {designed.node}
    </>
  );
};

export default SalesSummaryReport;
