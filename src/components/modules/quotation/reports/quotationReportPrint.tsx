import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import { useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';
import type { TFunction } from 'i18next';

import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { defaultTemplate, normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { DocType, PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { invoiceText, partyText, showDate } from './quotationReportShared';

/**
 * Print through the Paper Layout (Print Designer) for the three Quotation
 * reports.
 *
 * With `fallback` (the Register's own sheet) a branch that saved no layout
 * prints exactly what it always printed -- the saved layout is the only
 * trigger. Without one (Expiring Soon, Conversion Summary had no print before)
 * the designer's default paper prints instead.
 */
export const useDesignedPrint = (docType: DocType, title: string) => {
  const branchId = useSelector((state: any) => state.settings?.data?.branch?.id);
  const [doc, setDoc] = useState<{ template: PrintTemplate; data: DocumentData } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const printDoc = useReactToPrint({ contentRef: ref, documentTitle: title, onAfterPrint: () => setDoc(null) });

  useEffect(() => {
    if (!doc) return undefined;
    // One commit after it is on the page, and a moment for the letterhead image.
    const timer = setTimeout(() => printDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);

  // The Rows and Font boxes a screen can put before its Print button
  // (`printBoxes`), for screens that have none of their own. Empty means "as
  // the layout says": nothing is laid over it and printing is what it was.
  const [boxRows, setBoxRows] = useState(0);
  const [boxFont, setBoxFont] = useState(0);
  const readBox = (event: ChangeEvent<HTMLInputElement>, set: (n: number) => void) => {
    const value = parseInt(event.target.value, 10);
    set(Number.isNaN(value) || value < 0 ? 0 : value);
  };
  const printBoxes = (
    <>
      <PrintRowsInput
        id={`${docType}-print-rows`}
        name="perPage"
        label=""
        type="text"
        value={boxRows.toString()}
        onChange={(event) => readBox(event, setBoxRows)}
        className="font-medium text-sm w-20! text-center"
      />
      <PrintFontInput
        id={`${docType}-print-font`}
        name="fontSize"
        label=""
        type="text"
        value={boxFont ? boxFont.toString() : ''}
        placeholder={String(defaultTemplate(docType).fontSize)}
        onChange={(event) => readBox(event, setBoxFont)}
        className="font-medium text-sm w-20! text-center"
      />
    </>
  );

  // `over`: what the screen's own toolbar says (Rows, Font), laid over the layout.
  const print = async (
    data: DocumentData,
    fallback?: () => void,
    // Settings laid over the layout, or a function that returns the adjusted layout.
    over?: Partial<PrintTemplate> | ((template: PrintTemplate) => PrintTemplate),
  ) => {
    // The boxes above, when the screen shows them and something was typed.
    const fromBoxes: Partial<PrintTemplate> = {
      ...(boxRows > 0 ? { rowsPerPage: boxRows } : {}),
      ...(boxFont > 0 ? { fontSize: boxFont } : {}),
    };
    const boxesSet = Object.keys(fromBoxes).length > 0;
    let layout: any = null;
    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/${docType}`, { params: { branch_id: branchId } });
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }
    // A screen's own sheet cannot be told a row count or a type size, so once
    // the boxes say something the designer's paper prints instead of it.
    if (!layout && fallback && !boxesSet) {
      fallback();
      return;
    }
    const base = layout ? normalizeTemplate(layout, docType) : defaultTemplate(docType);
    const laid = typeof over === 'function' ? over(base) : { ...base, ...over };
    setDoc({ template: { ...laid, ...fromBoxes }, data });
  };

  const node = doc ? (
    <div className="hidden">
      <DocumentPrint ref={ref} template={doc.template} data={doc.data} />
    </div>
  ) : null;

  return { print, node, printBoxes };
};

/* ---------------- Adapters: the screen's rows -> designer data ---------------- */

const quoteNo = (row: any, t: TFunction) =>
  `${row?.quotation_no ?? ''}${Number(row?.revision) ? ` (${t('quotationReport.col.rev')} ${row.revision})` : ''}`;

const statusText = (row: any, t: TFunction) =>
  [t(`quotationReport.status.${row?.status}`), row?.is_expired ? t('quotationReport.status.expired') : '']
    .filter(Boolean)
    .join(', ');

const quoteLine = (row: any, t: TFunction) => ({
  qt_no: quoteNo(row, t),
  qt_date: showDate(row?.quotation_date),
  qt_party: partyText(row),
  qt_valid_until: showDate(row?.valid_until),
  qt_status: statusText(row, t),
  amount: Number(row?.total) || 0,
});

export const toRegisterDocumentData = (opts: {
  rows: any[];
  grandTotal: number;
  startDate: Date | null;
  endDate: Date | null;
  customerLabel: string;
  statusLabel: string;
  t: TFunction;
}): DocumentData => ({
  basic: {
    report_period: `${showDate(opts.startDate)} — ${showDate(opts.endDate)}`,
    qt_customer_filter: opts.customerLabel,
    qt_status_filter: opts.statusLabel,
    qt_count: String(opts.rows.length),
    qt_grand_total: opts.grandTotal,
  },
  products: opts.rows.map((row, index) => ({ sl: index + 1, ...quoteLine(row, opts.t), qt_invoices: invoiceText(row) })),
});

export const daysLeftOf = (row: any) =>
  row?.days_left ?? (row?.valid_until ? dayjs(row.valid_until).startOf('day').diff(dayjs().startOf('day'), 'day') : '');

export const toExpiringDocumentData = (opts: { soon: any[]; expired: any[]; days: number; t: TFunction }): DocumentData => {
  const line = (row: any) => ({ ...quoteLine(row, opts.t), qt_days_left: String(daysLeftOf(row)) });
  return {
    basic: {
      qt_within: opts.t('quotationReport.expiring.days', { count: opts.days }),
      as_on_date: showDate(new Date()),
      qt_soon_count: String(opts.soon.length),
      qt_expired_count: String(opts.expired.length),
    },
    products: [
      { __heading: opts.t('quotationReport.expiring.soon') },
      ...opts.soon.map(line),
      { __heading: opts.t('quotationReport.expiring.already') },
      ...opts.expired.map(line),
    ],
  };
};

export const toConversionDocumentData = (opts: {
  data: any;
  startDate: Date | null;
  endDate: Date | null;
  count: (n: any) => string;
  percent: (n: any) => string;
}): DocumentData => {
  const d = opts.data ?? {};
  const byUser: any[] = Array.isArray(d.by_user) ? d.by_user : [];
  return {
    basic: {
      report_period: `${showDate(opts.startDate)} — ${showDate(opts.endDate)}`,
      qt_total_count: opts.count(d.total_count),
      qt_quoted_amount: Number(d.quoted_amount) || 0,
      qt_converted_count: opts.count(d.converted_count),
      qt_partly_count: opts.count(d.partly_count),
      qt_rejected_count: opts.count(d.rejected_count),
      qt_open_count: opts.count(d.open_count),
      qt_expired_count: opts.count(d.expired_count),
      qt_conversion_rate: opts.percent(d.conversion_rate),
      qt_invoiced_amount: Number(d.invoiced_amount) || 0,
      qt_avg_days: d.avg_days_to_convert == null ? '—' : (Number(d.avg_days_to_convert) || 0).toFixed(1),
    },
    products: byUser.map((r, index) => ({
      sl: index + 1,
      qt_user: r.name || `#${r.user_id}`,
      qt_user_count: opts.count(r.count),
      qt_user_converted: opts.count(r.converted),
      qt_user_rate: opts.percent(r.rate),
      amount: Number(r.amount) || 0,
    })),
  };
};
