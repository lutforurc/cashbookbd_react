import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiRefreshCcw, FiSearch } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../utils/utils-functions/appDate';

import HelmetTitle from '../../utils/others/HelmetTitle';
import InputDatePicker from '../../utils/fields/DatePicker';
import { ButtonLoading, PrintButton } from '../../../pages/UiElements/CustomButtons';
import Table from '../../utils/others/Table';
import PrintRowsInput from '../../utils/fields/PrintRowsInput';
import PrintFontInput from '../../utils/fields/PrintFontInput';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import httpService from '../../services/httpService';
import { API_DELIVERY_REPORT_URL, API_PRINT_TEMPLATE_URL } from '../../services/apiRoutes';
import DeliveryReportPrint, { deliveryDate, deliveryStatusLabel } from './DeliveryReportPrint';
import { FIELD_LABEL, FIELD_SELECT } from '../../../theme/fieldStyles';
import DocumentPrint from '../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../utils/print-designer/printTemplate';
import { toDeliveryReportDocumentData } from './deliveryReportDocumentData';
import { PAPER_TABLE_CLASS, paperFootRow, paperToScreenColumns, usePaperTemplate } from '../../utils/print-designer/paperScreenColumns';

/** 'YYYY-MM-DD' <-> Date, the translation the rest of the app makes. */
const asDate = (value: string) => (value ? new Date(value) : null);
const asText = (date: Date | null) =>
  date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`
    : '';

/** The server's row cap (DeliveryService::report limit). */
const REPORT_ROW_LIMIT = 500;

// The words come from the print, so the screen and the paper cannot disagree;
// only the colour is the screen's own.
const statusMeta = (status: string, t: (key: string) => string) => {
  const label = deliveryStatusLabel(status, t);
  switch (status) {
    case 'complete':
      return { label, cls: 'text-green-600 font-semibold' };
    case 'partial':
      return { label, cls: 'text-amber-600 font-semibold' };
    case 'none':
      return { label, cls: 'text-red-600 font-semibold' };
    case 'closed':
      return { label, cls: 'text-slate-600 font-semibold' };
    default:
      return { label, cls: 'text-gray-500' };
  }
};

/**
 * Delivery Report: which invoices are fully delivered, which are partial, and
 * which have not gone out at all -- one row per invoice.
 *
 * Only invoices that actually deliver are listed by default (mode = delivery),
 * because an invoice that took its own stock can never be "delivered" and would
 * otherwise sit here as a permanent "not delivered". Switch to "All invoices" to
 * see them too.
 */
const DeliveryReport = () => {
  const { t } = useTranslation('common');
  // The dashboard's links carry its window (and branch), so the report opens
  // on the same invoices the dashboard was counting.
  const [searchParams] = useSearchParams();
  const branchParam = searchParams.get('branch') || '';
  const [from, setFrom] = useState(searchParams.get('from') || '');
  const [to, setTo] = useState(searchParams.get('to') || '');
  const [status, setStatus] = useState('');
  const [mode, setMode] = useState('delivery');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  // The Cash Book's two print boxes: 0 rows = one block, the browser breaks it.
  const [perPage, setPerPage] = useState<number>(0);
  const [fontSize, setFontSize] = useState<number>(10);
  const printRef = useRef<HTMLDivElement>(null);

  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('delivery.report.title'),
  });

  // The branch's own layout from Paper Layout, when one is saved. Set at the
  // click, printed once it is on the page, cleared after -- DueList's shape.
  const [designDoc, setDesignDoc] = useState<{ template: PrintTemplate; data: DocumentData } | null>(null);
  const designDocRef = useRef<HTMLDivElement>(null);
  const printDesignDoc = useReactToPrint({
    contentRef: designDocRef,
    documentTitle: t('delivery.report.title'),
    onAfterPrint: () => setDesignDoc(null),
  });
  useEffect(() => {
    if (!designDoc) return undefined;
    // The short wait is for the letterhead image PadPrinting loads.
    const timer = setTimeout(() => printDesignDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designDoc]);

  /**
   * Print: the branch's saved `delivery_report` layout where there is one, and
   * the report's own paper where there is not. Any failure -- none saved,
   * server behind, connection dropped -- falls through to the own paper. Rows
   * and Font are the screen's, over the layout.
   */
  const handlePrint = async () => {
    let layout: any = null;
    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/delivery_report`, {
        params: { branch_id: branchParam || undefined },
      });
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }

    if (!layout || !rows.length) {
      printBespoke();
      return;
    }

    const statusWords: Record<string, string> = {
      complete: t('delivery.reportStatus.complete'),
      partial: t('delivery.reportStatus.partial'),
      none: t('delivery.reportStatus.none'),
      closed: t('delivery.reportStatus.closed'),
    };
    const template = normalizeTemplate(layout, 'delivery_report');
    setDesignDoc({
      template: { ...template, rowsPerPage: Number(perPage), fontSize: Number(fontSize) },
      data: toDeliveryReportDocumentData({
        rows,
        startDate: from ? dayjs(from).format(appDayjsFormat()) : undefined,
        endDate: to ? dayjs(to).format(appDayjsFormat()) : undefined,
        statusFilter: statusWords[status] ?? t('delivery.report.all'),
        invoiceFilter: mode === 'all' ? t('delivery.report.allInvoices') : t('delivery.report.deliveryInvoices'),
        t,
      }),
    });
  };

  const handlePerPageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setPerPage(Number.isNaN(value) ? 0 : value);
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setFontSize(Number.isNaN(value) ? 10 : value);
  };

  const runReport = (body: Record<string, any>) => {
    setLoading(true);
    httpService
      .post(API_DELIVERY_REPORT_URL, { ...body, branch_id: branchParam || undefined })
      .then((res) => {
        // A refusal rides HTTP 200 with success:false.
        if (res?.data?.success === false) {
          toast.error(res?.data?.message || t('delivery.report.loadFailed'));
          setRows([]);
          return;
        }
        const data = res?.data?.data?.data;
        setRows(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        toast.error(err?.message || t('delivery.report.loadFailed'));
        setRows([]);
      })
      .finally(() => setLoading(false));
  };

  const fetchReport = () =>
    runReport({
      from: from || undefined,
      to: to || undefined,
      status: status || undefined,
      mode,
    });

  useEffect(() => {
    fetchReport();
  }, []);

  const handleReset = () => {
    setFrom('');
    setTo('');
    setStatus('');
    setMode('delivery');
    runReport({ mode: 'delivery' });
  };

  const summary = useMemo(() => {
    const counts = { complete: 0, partial: 0, none: 0, closed: 0 };
    rows.forEach((row) => {
      if (counts[row.status] !== undefined) counts[row.status] += 1;
    });
    return counts;
  }, [rows]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => ({
          ordered: acc.ordered + Number(row.ordered || 0),
          delivered: acc.delivered + Number(row.delivered || 0),
          cancelled: acc.cancelled + Number(row.cancelled || 0),
          pending: acc.pending + Number(row.pending || 0),
        }),
        { ordered: 0, delivered: 0, cancelled: 0, pending: 0 },
      ),
    [rows],
  );

  const columns = [
    {
      key: 'sl',
      header: t('delivery.col.sl'),
      width: '70px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_row: any, index: number) => <span>{index + 1}</span>,
    },
    { key: 'vr_no', header: t('delivery.col.invoiceNo'), width: '130px', headerClass: 'text-center', cellClass: 'text-center' },
    {
      key: 'vr_date',
      header: t('delivery.col.date'),
      width: '100px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => deliveryDate(row.vr_date),
    },
    {
      key: 'customer_name',
      header: t('delivery.col.customer'),
      render: (row: any) => <span>{row.customer_name || '-'}</span>,
    },
    {
      key: 'ordered',
      header: t('delivery.col.ordered'),
      width: '100px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(Number(row.ordered || 0)),
    },
    {
      key: 'delivered',
      header: t('delivery.col.delivered'),
      width: '100px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(Number(row.delivered || 0)),
    },
    {
      key: 'cancelled',
      header: t('delivery.col.cancelled'),
      width: '100px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(Number(row.cancelled || 0)),
    },
    {
      key: 'pending',
      header: t('delivery.col.pending'),
      width: '100px',
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(Number(row.pending || 0)),
    },
    {
      key: 'status',
      header: t('delivery.col.status'),
      width: '160px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any) => {
        const meta = statusMeta(row.status, t);
        return <span className={meta.cls}>{meta.label}</span>;
      },
    },
  ];

  /*
   * ⚠️ THE SAVED PAPER DRAWS THE TABLE. Where the branch has a Delivery Report
   * layout, the screen shows its columns, names, lines and Own format -- the
   * cells the print writes (paperScreenColumns.tsx) -- with the Status line in
   * its colour and the four totals under the paper's own figure columns.
   * No layout: the screen's own columns, as before.
   */
  const reportPaper = usePaperTemplate('delivery_report', undefined);
  const reportRows = useMemo(() => {
    if (!reportPaper) return null;
    const adapted = toDeliveryReportDocumentData({ rows, statusFilter: '', invoiceFilter: '', t }).products;
    return new Map<any, any>(rows.map((row: any, index: number) => [row, adapted?.[index]]));
  }, [reportPaper, rows, t]);
  const shownColumns: any[] =
    reportPaper && reportRows
      ? paperToScreenColumns(reportPaper, {
          rowOf: (data) => reportRows.get(data),
          lineClass: (data, _row, _line, column) => (column.field === 'delivery_status' ? statusMeta(data?.status, t).cls : ''),
        })
      : columns;
  const reportFoot =
    reportPaper && reportRows
      ? paperFootRow(
          reportPaper,
          {
            ordered: thousandSeparator(totals.ordered),
            delivered: thousandSeparator(totals.delivered),
            cancelled: thousandSeparator(totals.cancelled),
            pending: thousandSeparator(totals.pending),
          },
          t('delivery.report.total'),
        )
      : null;

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={t('delivery.report.title')} />
      </div>

      <div className="print:hidden mb-3 grid grid-cols-1 md:grid-cols-6 gap-2 items-end rounded border border-[rgb(var(--c-border))] p-3">
        <InputDatePicker
          onRange={(from, to) => {
            ((date: Date | null) => setFrom(asText(date)))(from);
            ((date: Date | null) => setTo(asText(date)))(to);
          }}
          id="from"
          name="from"
          label={t('delivery.report.from')}
          className="font-medium text-sm w-full"
          selectedDate={asDate(from)}
          setSelectedDate={(date: Date | null) => setFrom(asText(date))}
          setCurrentDate={() => undefined}
        />
        <InputDatePicker
          id="to"
          name="to"
          label={t('delivery.report.to')}
          className="font-medium text-sm w-full"
          selectedDate={asDate(to)}
          setSelectedDate={(date: Date | null) => setTo(asText(date))}
          setCurrentDate={() => undefined}
        />
        <div>
          <label className={`${FIELD_LABEL} text-sm`}>{t('delivery.col.status')}</label>
          <select
            className={`${FIELD_SELECT} w-full px-2 text-sm`}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t('delivery.report.all')}</option>
            <option value="complete">{t('delivery.reportStatus.complete')}</option>
            <option value="partial">{t('delivery.reportStatus.partial')}</option>
            <option value="none">{t('delivery.reportStatus.none')}</option>
            <option value="closed">{t('delivery.reportStatus.closed')}</option>
          </select>
        </div>
        <div>
          <label className={`${FIELD_LABEL} text-sm`}>{t('delivery.report.invoices')}</label>
          <select
            className={`${FIELD_SELECT} w-full px-2 text-sm`}
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="delivery">{t('delivery.report.deliveryInvoices')}</option>
            <option value="all">{t('delivery.report.allInvoices')}</option>
          </select>
        </div>
        <ButtonLoading
          onClick={fetchReport}
          buttonLoading={loading}
          label={t('delivery.report.search')}
          responsiveLabel="xl"
          className="whitespace-nowrap"
          icon={<FiSearch className="text-lg mr-2" />}
        />
        <ButtonLoading
          onClick={handleReset}
          buttonLoading={false}
          label={t('delivery.report.reset')}
          responsiveLabel="xl"
          className="whitespace-nowrap"
          icon={<FiRefreshCcw className="text-lg mr-2" />}
        />
      </div>

      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div className="text-sm">
          <span className="text-green-600">{t('delivery.reportStatus.complete')}: {summary.complete}</span>
          {'  ·  '}
          <span className="text-amber-600">{t('delivery.reportStatus.partial')}: {summary.partial}</span>
          {'  ·  '}
          <span className="text-red-600">{t('delivery.reportStatus.none')}: {summary.none}</span>
          {summary.closed > 0 && (
            <>
              {'  ·  '}
              <span className="text-slate-600">{t('delivery.reportStatus.closed')}: {summary.closed}</span>
            </>
          )}
          {rows.length >= REPORT_ROW_LIMIT && (
            <div className="mt-1 text-xs text-amber-600">{t('delivery.report.limitNote', { n: REPORT_ROW_LIMIT })}</div>
          )}
        </div>

        {/* Rows, Font and Print -- the Cash Book's own three controls. */}
        <div className="grid grid-cols-[minmax(88px,0.45fr)_minmax(88px,0.45fr)_auto] items-end gap-2">
          <PrintRowsInput
            id="perPage"
            name="perPage"
            label=""
            value={perPage.toString()}
            onChange={handlePerPageChange}
            type="text"
            className="font-medium text-sm w-20! text-center"
          />
          <PrintFontInput
            id="fontSize"
            name="fontSize"
            label=""
            value={fontSize.toString()}
            onChange={handleFontSizeChange}
            type="text"
            className="font-medium text-sm w-20! text-center"
          />
          <PrintButton onClick={handlePrint} label={t('delivery.report.print')} className="px-6" disabled={rows.length === 0} />
        </div>
      </div>

      <Table
        columns={shownColumns}
        tableClassName={reportFoot ? PAPER_TABLE_CLASS : undefined}
        data={rows}
        getRowKey={(row) => row.mtm_id}
        noDataMessage={loading ? t('delivery.loading') : t('delivery.report.noInvoices')}
        footerRows={
          rows.length && reportFoot
            ? [reportFoot]
            : rows.length
            ? [
                [
                  { label: t('delivery.report.total'), colSpan: 4, className: 'text-right' },
                  { label: thousandSeparator(totals.ordered), className: 'text-right' },
                  { label: thousandSeparator(totals.delivered), className: 'text-right' },
                  { label: thousandSeparator(totals.cancelled), className: 'text-right' },
                  { label: thousandSeparator(totals.pending), className: 'text-right' },
                  { label: '' },
                ],
              ]
            : undefined
        }
      />

      {/* === Hidden Print Component === */}
      <div className="hidden">
        <DeliveryReportPrint
          ref={printRef}
          rows={rows}
          startDate={from ? dayjs(from).format(appDayjsFormat()) : undefined}
          endDate={to ? dayjs(to).format(appDayjsFormat()) : undefined}
          rowsPerPage={Number(perPage)}
          fontSize={Number(fontSize)}
        />
        {designDoc ? <DocumentPrint ref={designDocRef} template={designDoc.template} data={designDoc.data} /> : null}
      </div>
    </>
  );
};

export default DeliveryReport;
