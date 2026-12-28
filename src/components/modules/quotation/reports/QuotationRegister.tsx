import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from '../../../utils/print-designer/paperScreenColumns';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';
import { FiCheckSquare, FiRotateCcw } from 'react-icons/fi';

import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import httpService from '../../../services/httpService';
import { API_QUOTATION_REPORT_REGISTER_URL } from '../../../services/apiRoutes';
import {
  StatusBadge,
  asText,
  invoiceText,
  money,
  partyText,
  reportError,
  rowsOf,
  showDate,
  unwrap,
} from './quotationReportShared';
import { toRegisterDocumentData, useDesignedPrint } from './quotationReportPrint';

const STATUSES = [1, 2, 3, 4, 5, 7];

/**
 * Every quotation in a date range, latest revision only, with the sales
 * invoices made from it. The API returns the whole range in one answer (it is
 * not paged), so the paper prints exactly the rows on screen.
 */
export default function QuotationRegister() {
  const { t } = useTranslation();
  const [startDate, setStartDate] = useState<Date | null>(dayjs().startOf('month').toDate());
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [status, setStatus] = useState('');
  const [customer, setCustomer] = useState<any>(null);
  const [rows, setRows] = useState<any[] | null>(null);
  const [totals, setTotals] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(API_QUOTATION_REPORT_REGISTER_URL, {
        params: {
          from: asText(startDate),
          to: asText(endDate),
          status: status || undefined,
          customer_id: customer?.value || undefined,
        },
      });
      const payload = unwrap(response);
      setRows(rowsOf(payload));
      setTotals(payload?.totals ?? null);
    } catch (error: any) {
      reportError(error, t('quotationReport.loadFailed'));
      setRows(null);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStartDate(dayjs().startOf('month').toDate());
    setEndDate(new Date());
    setStatus('');
    setCustomer(null);
    setRows(null);
    setTotals(null);
  };

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('quotationReport.register.title') });
  // The branch's saved Paper Layout, if any; none saved = handlePrint's own sheet.
  const designed = useDesignedPrint('quotation_register', t('quotationReport.register.title'));

  const list = rows ?? [];
  const grand = totals?.total ?? list.reduce((sum, row) => sum + (Number(row.total) || 0), 0);

  // ONE column list for the screen, the paper and the footer's colSpan.
  const columns = [
    { key: 'sl', header: t('quotationReport.col.sl'), cellClass: 'w-14', render: (_r: any, i: number) => i + 1 },
    {
      key: 'no',
      header: t('quotationReport.col.no'),
      cellClass: 'whitespace-nowrap',
      render: (r: any) => (
        <Link to={`/quotation/view/${r.id}`} className="text-primary hover:underline">
          {r.quotation_no}
          {Number(r.revision) ? ` (${t('quotationReport.col.rev')} ${r.revision})` : ''}
        </Link>
      ),
    },
    { key: 'date', header: t('quotationReport.col.date'), cellClass: 'whitespace-nowrap', render: (r: any) => showDate(r.quotation_date) },
    { key: 'party', header: t('quotationReport.col.customer'), render: (r: any) => partyText(r) },
    { key: 'valid', header: t('quotationReport.col.validUntil'), cellClass: 'whitespace-nowrap', render: (r: any) => showDate(r.valid_until) },
    { key: 'status', header: t('quotationReport.col.status'), render: (r: any) => <StatusBadge row={r} /> },
    { key: 'total', header: t('quotationReport.col.total'), headerClass: 'text-right', cellClass: 'text-right', render: (r: any) => money(r.total) },
    { key: 'invoices', header: t('quotationReport.col.invoices'), render: (r: any) => invoiceText(r) },
  ];

  const footerRows = list.length
    ? [[
        { label: t('quotationReport.total'), colSpan: 6, className: 'text-right font-semibold' },
        { label: money(grand), className: 'text-right font-semibold' },
        { label: '' },
      ]]
    : [];

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Quotation
   * Register layout, the screen shows its columns, names, lines and Own format
   * -- the cells the print writes (paperScreenColumns.tsx) -- the quotation
   * number still opens the quotation, and the Total sits under the paper's own
   * Total column. No layout: the screen's own columns, as before.
   */
  const navigate = useNavigate();
  const registerPaper = usePaperTemplate('quotation_register', undefined);
  const registerProducts: any[] = registerPaper
    ? toRegisterDocumentData({ rows: list, grandTotal: 0, startDate, endDate, customerLabel: '', statusLabel: '', t }).products ?? []
    : [];
  const registerRowOf = new Map<any, any>(list.map((row: any, index: number) => [row, registerProducts[index]]));
  const shownColumns: any[] = registerPaper
    ? paperToScreenColumns(registerPaper, {
        rowOf: (data) => registerRowOf.get(data),
        linkFor: (data, row, line) => (line && line === row.qt_no ? () => navigate(`/quotation/view/${data.id}`) : undefined),
      })
    : columns;
  const shownFooterRows =
    registerPaper && list.length ? [paperFootRow(registerPaper, { amount: money(grand) }, t('quotationReport.total'))] : footerRows;

  // The same label the date pickers and the status dropdown draw.
  const label = `${FIELD_LABEL} block text-sm`;

  return (
    <div>
      <HelmetTitle title={t('quotationReport.register.title')} />

      {/* The fields share the width (two dates side by side even on a phone),
          and the buttons sit at the right of the last line. */}
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[min(140px,100%)] flex-1 xl:min-w-[min(120px,100%)]">
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }} label={t('quotationReport.from')} className="w-full text-sm font-medium" selectedDate={startDate} setSelectedDate={setStartDate} setCurrentDate={setStartDate} />
        </div>
        <div className="min-w-[min(140px,100%)] flex-1 xl:min-w-[min(120px,100%)]">
          <InputDatePicker label={t('quotationReport.to')} className="w-full text-sm font-medium" selectedDate={endDate} setSelectedDate={setEndDate} setCurrentDate={setEndDate} />
        </div>
        <div className="min-w-[min(140px,100%)] flex-1 xl:min-w-[min(120px,100%)]">
          <DropdownCommon
            id="quotationRegisterStatus"
            name="status"
            label={t('quotationReport.col.status')}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            data={[
              { id: '', name: t('quotationReport.allStatus') },
              ...STATUSES.map((s) => ({ id: s, name: t(`quotationReport.status.${s}`) })),
            ]}
          />
        </div>
        <div className="min-w-[min(220px,100%)] flex-[2]">
          <label className={label}>{t('quotationReport.col.customer')}</label>
          <DdlMultiline
            acType={''}
            value={customer}
            onSelect={(option: any) => setCustomer(option ? { value: option.value, label: option.label } : null)}
            className="w-full"
          />
        </div>
        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
          <ButtonLoading onClick={load} buttonLoading={loading} label={t('quotationReport.apply')} icon={<FiCheckSquare />} className="px-6" />
          <ButtonLoading onClick={reset} buttonLoading={false} label={t('quotationReport.reset')} icon={<FiRotateCcw />} className="px-4" />
          {designed.printBoxes}
          <PrintButton
            onClick={() =>
              designed.print(
                toRegisterDocumentData({
                  rows: list,
                  grandTotal: Number(grand) || 0,
                  startDate,
                  endDate,
                  customerLabel: customer?.label ?? '',
                  statusLabel: status ? t(`quotationReport.status.${status}`) : t('quotationReport.allStatus'),
                  t,
                }),
                handlePrint,
              )
            }
            label={t('quotationReport.print')} className="px-6" disabled={!list.length} />
        </div>
      </div>

      {loading ? <Loader /> : null}

      <Table
        columns={shownColumns}
        tableClassName={registerPaper ? PAPER_TABLE_CLASS : undefined}
        data={list}
        footerRows={shownFooterRows}
        getRowKey={(r: any) => r.id}
        noDataMessage={rows ? t('quotationReport.noData') : t('quotationReport.pressApply')}
      />

      {designed.node}
      <div className="hidden">
        <div ref={printRef} className="p-8 text-sm text-gray-900 print-root">
          <PrintStyles orientation="landscape" />
          <div className="print-page">
            <PadPrinting />
            <h1 className="text-center text-2xl font-bold">{t('quotationReport.register.title')}</h1>
            <div className="mb-2 text-center text-xs">
              {showDate(startDate)} — {showDate(endDate)}
              {customer?.label ? ` · ${customer.label}` : ''}
            </div>
            <table className="w-full border-collapse" style={{ fontSize: 10 }}>
              <thead className="bg-gray-100">
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className={`border border-gray-900 px-1.5 py-1 ${c.headerClass ?? 'text-left'}`}>{c.header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((r, i) => (
                  <tr key={r.id} className="avoid-break">
                    {columns.map((c) => (
                      <td key={c.key} className={`border border-gray-900 px-1.5 py-1 ${c.cellClass ?? ''}`}>
                        {c.key === 'no'
                          ? `${r.quotation_no}${Number(r.revision) ? ` (${t('quotationReport.col.rev')} ${r.revision})` : ''}`
                          : c.key === 'status'
                            ? [t(`quotationReport.status.${r.status}`), r.is_expired ? t('quotationReport.status.expired') : ''].filter(Boolean).join(', ')
                            : c.render(r, i)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td colSpan={6} className="border border-gray-900 px-1.5 py-1 text-right">{t('quotationReport.total')}</td>
                  <td className="border border-gray-900 px-1.5 py-1 text-right">{money(grand)}</td>
                  <td className="border border-gray-900" />
                </tr>
              </tfoot>
            </table>
            <PrintFooter fixed fontSize={10} />
          </div>
        </div>
      </div>
    </div>
  );
}
