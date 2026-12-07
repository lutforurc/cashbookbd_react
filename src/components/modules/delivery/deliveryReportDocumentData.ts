import type { DocumentData } from '../../utils/print-designer/DocumentPrint';
import { deliveryStatusLabel, type DeliveryReportRow } from './DeliveryReportPrint';

type Options = {
  rows: DeliveryReportRow[];
  /** The two dates as the bespoke print shows them; both empty = all dates. */
  startDate?: string;
  endDate?: string;
  /** The filter words already in the screen's language. */
  statusFilter: string;
  invoiceFilter: string;
  t: (key: string, options?: any) => string;
};

/**
 * The Delivery Report's rows as a `delivery_report` paper's data. The rows are
 * the screen's own, copied, never re-derived; the four totals are left to the
 * renderer, which sums the same four columns.
 */
export const toDeliveryReportDocumentData = ({
  rows,
  startDate,
  endDate,
  statusFilter,
  invoiceFilter,
  t,
}: Options): DocumentData => {
  const list = Array.isArray(rows) ? rows : [];
  const count = (status: string) => list.filter((row) => row?.status === status).length;

  return {
    basic: {
      report_period:
        startDate || endDate
          ? t('delivery.report.dateRange', { from: startDate || '-', to: endDate || '-' })
          : t('delivery.report.allDates'),
      status_filter: statusFilter,
      invoice_filter: invoiceFilter,
      invoice_count: list.length,
      complete_count: count('complete'),
      partial_count: count('partial'),
      none_count: count('none'),
      closed_count: count('closed'),
    },
    products: list.map((row) => ({
      vr_no: row?.vr_no ?? '',
      vr_date: row?.vr_date ?? '',
      customer_name: row?.customer_name || '-',
      ordered: Number(row?.ordered || 0),
      delivered: Number(row?.delivered || 0),
      cancelled: Number(row?.cancelled || 0),
      pending: Number(row?.pending || 0),
      delivery_status: deliveryStatusLabel(row?.status, t),
    })),
  };
};
